require("../../setup");

const { describe, it, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const { app } = require("../../../src/app");
const { AppError } = require("../../../src/errors");
const ordersService = require("../../../src/services/orders.service");

const validOrder = {
    origin: ["22.3193", "114.1694"],
    destination: ["22.2783", "114.1747"],
};

beforeEach(() => {
    // keep the request logs out of the test output
    mock.method(console, "log", () => {});
    mock.method(console, "error", () => {});
});

afterEach(() => {
    mock.restoreAll();
});

describe("POST /orders", () => {
    it("returns the created order", async () => {
        const order = { id: 1, distance: 7134, status: "UNASSIGNED" };
        const createOrder = mock.method(
            ordersService,
            "createOrder",
            async () => ({ order, replayed: false }),
        );

        const res = await request(app).post("/orders").send(validOrder);

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, order);
        assert.equal(res.headers["idempotent-replayed"], undefined);
        assert.deepEqual(createOrder.mock.calls[0].arguments[0], {
            origin: { lat: "22.3193", lng: "114.1694" },
            destination: { lat: "22.2783", lng: "114.1747" },
            idempotencyKey: null,
        });
    });

    it("marks the response when the idempotency key was used before", async () => {
        const order = { id: 1, distance: 7134, status: "UNASSIGNED" };
        const createOrder = mock.method(
            ordersService,
            "createOrder",
            async () => ({ order, replayed: true }),
        );

        const res = await request(app)
            .post("/orders")
            .set("Idempotency-Key", "abc-123")
            .send(validOrder);

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, order);
        assert.equal(res.headers["idempotent-replayed"], "true");
        assert.equal(
            createOrder.mock.calls[0].arguments[0].idempotencyKey,
            "abc-123",
        );
    });

    it("returns 400 for an idempotency key that is too long", async () => {
        const createOrder = mock.method(ordersService, "createOrder");

        const res = await request(app)
            .post("/orders")
            .set("Idempotency-Key", "k".repeat(256))
            .send(validOrder);

        assert.equal(res.status, 400);
        assert.equal(createOrder.mock.callCount(), 0);
    });

    it("returns 400 for an invalid body", async () => {
        const createOrder = mock.method(ordersService, "createOrder");

        // numbers instead of strings
        const res = await request(app)
            .post("/orders")
            .send({ ...validOrder, origin: [22.3193, 114.1694] });

        assert.equal(res.status, 400);
        assert.equal(typeof res.body.error, "string");
        assert.equal(createOrder.mock.callCount(), 0);
    });

    it("returns the error when the distance lookup fails", async () => {
        mock.method(ordersService, "createOrder", async () => {
            throw new AppError(502, "Failed to get distance from Google Maps");
        });

        const res = await request(app).post("/orders").send(validOrder);

        assert.equal(res.status, 502);
        assert.deepEqual(res.body, {
            error: "Failed to get distance from Google Maps",
        });
    });
});

describe("PATCH /orders/:id", () => {
    it("takes the order", async () => {
        const takeOrder = mock.method(ordersService, "takeOrder", async () => {});

        const res = await request(app)
            .patch("/orders/5")
            .send({ status: "TAKEN" });

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, { status: "SUCCESS" });
        assert.deepEqual(takeOrder.mock.calls[0].arguments, [5]);
    });

    it("returns 409 when the order is already taken", async () => {
        mock.method(ordersService, "takeOrder", async () => {
            throw new AppError(409, "Order has already been taken");
        });

        const res = await request(app)
            .patch("/orders/5")
            .send({ status: "TAKEN" });

        assert.equal(res.status, 409);
        assert.deepEqual(res.body, { error: "Order has already been taken" });
    });

    it("returns 400 for a bad id or status", async () => {
        const takeOrder = mock.method(ordersService, "takeOrder");

        const badId = await request(app)
            .patch("/orders/abc")
            .send({ status: "TAKEN" });
        const badStatus = await request(app)
            .patch("/orders/5")
            .send({ status: "DONE" });

        assert.equal(badId.status, 400);
        assert.equal(badStatus.status, 400);
        assert.equal(takeOrder.mock.callCount(), 0);
    });
});

describe("GET /orders", () => {
    it("returns a page of orders", async () => {
        const orders = [
            { id: 3, distance: 500, status: "TAKEN" },
            { id: 4, distance: 900, status: "UNASSIGNED" },
        ];
        const listOrders = mock.method(
            ordersService,
            "listOrders",
            async () => orders,
        );

        const res = await request(app).get("/orders?page=2&limit=2");

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, orders);
        assert.deepEqual(listOrders.mock.calls[0].arguments[0], {
            page: 2,
            limit: 2,
            sort: "oldest",
        });
    });

    it("returns 400 for an invalid page or limit", async () => {
        const listOrders = mock.method(ordersService, "listOrders");

        for (const query of ["page=0&limit=10", "page=1&limit=abc", "page=1"]) {
            const res = await request(app).get(`/orders?${query}`);

            assert.equal(res.status, 400);
            assert.equal(typeof res.body.error, "string");
        }

        assert.equal(listOrders.mock.callCount(), 0);
    });
});

describe("CORS", () => {
    it("answers the browser preflight for the web frontend", async () => {
        const res = await request(app)
            .options("/orders/5")
            .set("Origin", "http://localhost:5173")
            .set("Access-Control-Request-Method", "PATCH");

        assert.equal(res.status, 204);
        assert.equal(
            res.headers["access-control-allow-origin"],
            "http://localhost:5173",
        );
        assert.match(res.headers["access-control-allow-methods"], /PATCH/);
    });
});

describe("error responses", () => {
    it("returns JSON for an unknown route", async () => {
        const res = await request(app).get("/nope");

        assert.equal(res.status, 404);
        assert.deepEqual(res.body, { error: "Route not found" });
    });

    it("returns 400 for a malformed JSON body", async () => {
        const res = await request(app)
            .post("/orders")
            .set("Content-Type", "application/json")
            .send('{"origin":');

        assert.equal(res.status, 400);
        assert.equal(typeof res.body.error, "string");
    });

    it("hides unexpected errors behind a 500", async () => {
        mock.method(ordersService, "listOrders", async () => {
            throw new Error("connection lost");
        });

        const res = await request(app).get("/orders?page=1&limit=10");

        assert.equal(res.status, 500);
        assert.deepEqual(res.body, { error: "Internal server error" });
    });
});
