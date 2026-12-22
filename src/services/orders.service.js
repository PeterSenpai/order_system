const { ORDER_STATUS } = require("../constants");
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

module.exports = { createOrder, listOrders };
