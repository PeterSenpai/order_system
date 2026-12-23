const express = require("express");
const {
    validateCreateOrder,
    validateListOrders,
    validateTakeOrder,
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

router.patch("/:id", async (req, res) => {
    const { id } = validateTakeOrder(req.params, req.body);
    await ordersService.takeOrder(id);

    res.status(200).json({ status: "SUCCESS" });
});

module.exports = router;
