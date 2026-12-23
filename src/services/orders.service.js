const { ORDER_STATUS } = require("../constants");
const { AppError } = require("../errors");
const ordersRepository = require("../repositories/orders.repository");
const distanceService = require("./distance.service");

const createOrder = async ({ origin, destination }) => {
    // Distance first: if the lookup fails, no order row is written.
    // TODO: need some error handling later if we use API
    const distance = await distanceService.getDistance(origin, destination);

    const id = await ordersRepository.create({ origin, destination, distance });

    return { id, distance, status: ORDER_STATUS.UNASSIGNED };
};

const listOrders = async ({ page, limit }) => {
    const offset = (page - 1) * limit;

    return ordersRepository.findPage({ limit, offset });
};

const takeOrder = async (id) => {
    const taken = await ordersRepository.take(id);
    if (taken) {
        return;
    }

    const exists = await ordersRepository.exists(id);
    // Wrong id, no order exists with the given id.
    if (!exists) {
        throw new AppError(404, "Order not found");
    }
    // Order exists, but has already been taken.
    throw new AppError(409, "Order has already been taken");
};

module.exports = { createOrder, listOrders, takeOrder };
