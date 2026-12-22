const express = require("express");
const { validateCreateOrder } = require("../validators/orders.validator");
const ordersService = require("../services/orders.service");

const router = express.Router();

router.post("/", async (req, res) => {
    const input = validateCreateOrder(req.body);
    const order = await ordersService.createOrder(input);

    res.status(200).json(order);
});

module.exports = router;
