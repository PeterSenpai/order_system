require("../../setup");

const { describe, it, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const { config } = require("../../../src/config");
const db = require("../../../src/db");
const ordersService = require("../../../src/services/orders.service");
const { app } = require("../../../src/app");

// A service that runs one query, like the real one would.
const stubListOrders = () => {
    mock.method(db.pool, "execute", async () => [[]]);
    mock.method(ordersService, "listOrders", async () => {
        await db.execute("SELECT id FROM orders");
        return [];
    });
};

describe("demoTrace", () => {
    afterEach(() => {
        mock.restoreAll();
        config.demoMode = false;
    });

    it("returns what a request did, in demo mode", async () => {
        config.demoMode = true;
        stubListOrders();

        const res = await request(app).get("/orders?page=1&limit=5");

        const trace = JSON.parse(res.headers["x-demo-trace"]);
        assert.equal(trace.mysql.length, 1);
        assert.equal(trace.mysql[0].sql, "SELECT id FROM orders");
        assert.equal(trace.mysql[0].rows, 0);
        assert.deepEqual(trace.redis, []);
    });

    it("adds nothing outside demo mode", async () => {
        stubListOrders();

        const res = await request(app).get("/orders?page=1&limit=5");

        assert.equal(res.status, 200);
        assert.equal(res.headers["x-demo-trace"], undefined);
    });
});
