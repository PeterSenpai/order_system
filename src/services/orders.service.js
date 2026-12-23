const { ORDER_STATUS } = require("../constants");
const { AppError } = require("../errors");
const ordersRepository = require("../repositories/orders.repository");
const takeGate = require("../repositories/takeGate.repository");
const distanceService = require("./distance.service");

// Returns { order, replayed }. replayed is true when the idempotency key was
// seen before and the existing order is returned instead of a new one.
const createOrder = async ({ origin, destination, idempotencyKey }) => {
    // A retry of a request that already went through: skip Google entirely.
    if (idempotencyKey) {
        const existing =
            await ordersRepository.findByIdempotencyKey(idempotencyKey);
        if (existing) {
            console.log(`Idempotency key seen before, order ${existing.id}`);
            return { order: existing, replayed: true };
        }
    }

    // Distance first: if the lookup fails, no order row is written.
    // TODO: need some error handling later if we use API
    const distance = await distanceService.getDistance(origin, destination);

    const id = await ordersRepository.create({
        origin,
        destination,
        distance,
        idempotencyKey,
    });

    // Two requests with the same key ran at the same time and the other one
    // saved first. The unique index kept this one out, so return the winner.
    if (id === null) {
        const existing =
            await ordersRepository.findByIdempotencyKey(idempotencyKey);
        console.log(`Idempotency key used concurrently, order ${existing.id}`);
        return { order: existing, replayed: true };
    }

    return {
        order: { id, distance, status: ORDER_STATUS.UNASSIGNED },
        replayed: false,
    };
};

const listOrders = async ({ page, limit, sort }) => {
    const offset = (page - 1) * limit;

    return ordersRepository.findPage({ limit, offset, sort });
};

const takeOrder = async (id) => {
    // Redis lets the first request for an order through and turns the rest
    // away here, before they reach MySQL. MySQL still decides who really wins,
    // so this keeps working when Redis is down or has lost its data.
    const gate = await takeGate.claim(id);
    if (gate === "held") {
        throw new AppError(409, "Order has already been taken");
    }
    const claimed = gate === "claimed";

    let taken;
    try {
        taken = await ordersRepository.take(id);
    } catch (error) {
        if (claimed) {
            await takeGate.release(id);
        }
        throw error;
    }

    if (taken) {
        if (claimed) {
            await takeGate.confirm(id);
        }
        return;
    }

    const exists = await ordersRepository.exists(id);
    // Wrong id, no order exists with the given id.
    if (!exists) {
        if (claimed) {
            await takeGate.release(id);
        }
        throw new AppError(404, "Order not found");
    }
    // Order exists, but has already been taken.
    if (claimed) {
        await takeGate.confirm(id);
    }
    throw new AppError(409, "Order has already been taken");
};

module.exports = { createOrder, listOrders, takeOrder };
