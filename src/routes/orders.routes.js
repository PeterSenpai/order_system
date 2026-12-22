const express = require("express");
const {
    validateCreateOrder,
    validateListOrders,
} = require("../validators/orders.validator");
const ordersService = require("../services/orders.service");

const router = express.Router();

router.get("/", async (req, res) => {
    const { page, limit } = validateListOrders(req.query);
    const orders = await ordersService.listOrders({ page, limit });

    res.status(200).json(orders);
});

router.post("/", async (req, res) => {
    const input = validateCreateOrder(req.body);
    const order = await ordersService.createOrder(input);

    res.status(200).json(order);
});

module.exports = router;
