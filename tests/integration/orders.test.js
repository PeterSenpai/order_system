require("./setup");

const {
    describe,
    it,
    before,
    beforeEach,
    afterEach,
    after,
    mock,
} = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const { app } = require("../../src/app");
const { pool } = require("../../src/db");
const { migrate } = require("../../src/migrate");

// Nothing is stubbed here: the requests go through the real app into MySQL.
// Only Google is left out, so every order gets the fake distance.
const FAKE_DISTANCE = 1000;

const validOrder = {
    origin: ["22.3193", "114.1694"],
    destination: ["22.2783", "114.1747"],
};

const placeOrder = async () => {
    const res = await request(app).post("/orders").send(validOrder);

    return res.body.id;
};

const findRow = async (id) => {
    const [rows] = await pool.query("SELECT * FROM orders WHERE id = ?", [id]);

    return rows[0];
};

const countRows = async () => {
    const [rows] = await pool.query("SELECT COUNT(*) AS total FROM orders");

    return rows[0].total;
};

before(async () => {
    // the test database starts empty: build the tables the way the app does
    await migrate();
});

beforeEach(async () => {
    // keep the request logs out of the test output
    mock.method(console, "log", () => {});
    mock.method(console, "warn", () => {});

    // every test starts with an empty table, ids from 1 again
    await pool.query("TRUNCATE TABLE orders");
});

afterEach(() => {
    mock.restoreAll();
});

after(async () => {
    await pool.end();
});

describe("POST /orders", () => {
    it("stores the order and returns it", async () => {
        const res = await request(app).post("/orders").send(validOrder);

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, {
            id: 1,
            distance: FAKE_DISTANCE,
            status: "UNASSIGNED",
        });

        const row = await findRow(1);
        assert.equal(Number(row.origin_lat), 22.3193);
        assert.equal(Number(row.origin_lng), 114.1694);
        assert.equal(Number(row.destination_lat), 22.2783);
        assert.equal(Number(row.destination_lng), 114.1747);
        assert.equal(row.distance, FAKE_DISTANCE);
        assert.equal(row.status, "UNASSIGNED");
    });

    it("stores nothing when the body is invalid", async () => {
        const res = await request(app)
            .post("/orders")
            .send({ ...validOrder, origin: ["95", "114.1694"] });

        assert.equal(res.status, 400);
        assert.equal(typeof res.body.error, "string");
        assert.equal(await countRows(), 0);
    });
});

describe("GET /orders", () => {
    it("returns the orders page by page, oldest first", async () => {
        await placeOrder();
        await placeOrder();
        await placeOrder();

        const first = await request(app).get("/orders?page=1&limit=2");
        const second = await request(app).get("/orders?page=2&limit=2");

        assert.equal(first.status, 200);
        assert.deepEqual(first.body, [
            { id: 1, distance: FAKE_DISTANCE, status: "UNASSIGNED" },
            { id: 2, distance: FAKE_DISTANCE, status: "UNASSIGNED" },
        ]);
        assert.deepEqual(second.body, [
            { id: 3, distance: FAKE_DISTANCE, status: "UNASSIGNED" },
        ]);
    });

    it("returns an empty list past the last page", async () => {
        await placeOrder();

        const res = await request(app).get("/orders?page=2&limit=5");

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, []);
    });
});

describe("PATCH /orders/:id", () => {
    it("takes an order, and only once", async () => {
        const id = await placeOrder();

        const first = await request(app)
            .patch(`/orders/${id}`)
            .send({ status: "TAKEN" });
        const second = await request(app)
            .patch(`/orders/${id}`)
            .send({ status: "TAKEN" });

        assert.equal(first.status, 200);
        assert.deepEqual(first.body, { status: "SUCCESS" });
        assert.equal(second.status, 409);
        assert.equal(typeof second.body.error, "string");

        // the list shows the new status too
        const list = await request(app).get("/orders?page=1&limit=5");
        assert.equal(list.body[0].status, "TAKEN");
    });

    it("returns 404 for an order that does not exist", async () => {
        const res = await request(app)
            .patch("/orders/999")
            .send({ status: "TAKEN" });

        assert.equal(res.status, 404);
        assert.equal(typeof res.body.error, "string");
    });

    it("lets only one of many takes at the same time win", async () => {
        const id = await placeOrder();

        const responses = await Promise.all(
            Array.from({ length: 20 }, () =>
                request(app).patch(`/orders/${id}`).send({ status: "TAKEN" }),
            ),
        );

        const statuses = responses.map((res) => res.status);
        assert.equal(statuses.filter((status) => status === 200).length, 1);
        assert.equal(statuses.filter((status) => status === 409).length, 19);

        const row = await findRow(id);
        assert.equal(row.status, "TAKEN");
    });
});
