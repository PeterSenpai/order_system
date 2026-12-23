require("../../setup");

const { describe, it, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const { pool } = require("../../../src/db");
const ordersRepository = require("../../../src/repositories/orders.repository");

// Mocking query results by replacing the pool.execute method with a mock that returns the given result. The mock is restored after each test.
const mockQuery = (result) =>
    mock.method(pool, "execute", async () => [result]);

afterEach(() => {
    mock.restoreAll();
});

describe("orders repository", () => {
    it("create returns the new order id", async () => {
        const execute = mockQuery({ insertId: 42 });

        const id = await ordersRepository.create({
            origin: { lat: "22.3193", lng: "114.1694" },
            destination: { lat: "22.2783", lng: "114.1747" },
            distance: 7134,
        });

        assert.equal(id, 42);
        assert.deepEqual(execute.mock.calls[0].arguments[1], [
            "22.3193",
            "114.1694",
            "22.2783",
            "114.1747",
            7134,
            null,
        ]);
    });

    it("create returns null when the idempotency key is already used", async () => {
        mock.method(pool, "execute", async () => {
            const error = new Error("Duplicate entry");
            error.code = "ER_DUP_ENTRY";
            throw error;
        });

        const id = await ordersRepository.create({
            origin: { lat: "22.3193", lng: "114.1694" },
            destination: { lat: "22.2783", lng: "114.1747" },
            distance: 7134,
            idempotencyKey: "abc-123",
        });

        assert.equal(id, null);
    });

    it("findByIdempotencyKey returns the order, or null", async () => {
        const order = { id: 42, distance: 7134, status: "UNASSIGNED" };

        mockQuery([order]);
        assert.deepEqual(
            await ordersRepository.findByIdempotencyKey("abc-123"),
            order,
        );

        mock.restoreAll();
        mockQuery([]);
        assert.equal(await ordersRepository.findByIdempotencyKey("nope"), null);
    });

    it("findPage lists oldest first, or newest first with the created time", async () => {
        const execute = mockQuery([]);

        await ordersRepository.findPage({ limit: 5, offset: 10, sort: "oldest" });
        await ordersRepository.findPage({ limit: 5, offset: 10, sort: "newest" });

        const [oldest, newest] = execute.mock.calls.map((call) => call.arguments[0]);
        assert.doesNotMatch(oldest, /DESC|created_at/);
        assert.match(newest, /created_at AS createdAt/);
        assert.match(newest, /ORDER BY id DESC/);
        assert.deepEqual(execute.mock.calls[1].arguments[1], ["5", "10"]);
    });

    it("take only updates an order that is still unassigned", async () => {
        const execute = mockQuery({ affectedRows: 1 });

        const taken = await ordersRepository.take(5);

        // the status check sits inside the UPDATE, that is the race guard
        const [sql, params] = execute.mock.calls[0].arguments;
        assert.equal(taken, true);
        assert.match(sql, /WHERE id = \? AND status = \?/);
        assert.deepEqual(params, ["TAKEN", 5, "UNASSIGNED"]);
    });

    it("take returns false when no row was updated", async () => {
        mockQuery({ affectedRows: 0 });

        assert.equal(await ordersRepository.take(5), false);
    });

    it("exists tells whether the order is there", async () => {
        mockQuery([{ 1: 1 }]);
        assert.equal(await ordersRepository.exists(5), true);

        mock.restoreAll();
        mockQuery([]);
        assert.equal(await ordersRepository.exists(5), false);
    });
});
