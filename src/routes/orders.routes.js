const express = require("express");
const {
    validateCreateOrder,
    validateListOrders,
    validateTakeOrder,
    validateIdempotencyKey,
} = require("../validators/orders.validator");
const ordersService = require("../services/orders.service");

const router = express.Router();

router.get("/", async (req, res) => {
    const { page, limit, sort } = validateListOrders(req.query);
    const orders = await ordersService.listOrders({ page, limit, sort });

    res.status(200).json(orders);
});

router.post("/", async (req, res) => {
    const input = validateCreateOrder(req.body);
    const idempotencyKey = validateIdempotencyKey(req.get("Idempotency-Key"));

    const { order, replayed } = await ordersService.createOrder({
        ...input,
        idempotencyKey,
    });

    // Tells the client this is the order from an earlier identical request.
    if (replayed) {
        res.set("Idempotent-Replayed", "true");
    }

    res.status(200).json(order);
});

router.patch("/:id", async (req, res) => {
    const { id } = validateTakeOrder(req.params, req.body);
    await ordersService.takeOrder(id);

    res.status(200).json({ status: "SUCCESS" });
});

module.exports = router;
