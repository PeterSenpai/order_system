require("../../setup");

const { describe, it, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const { AppError } = require("../../../src/errors");
const ordersService = require("../../../src/services/orders.service");
const ordersRepository = require("../../../src/repositories/orders.repository");
const takeGate = require("../../../src/repositories/takeGate.repository");
const distanceService = require("../../../src/services/distance.service");

const origin = { lat: "22.3193", lng: "114.1694" };
const destination = { lat: "22.2783", lng: "114.1747" };

beforeEach(() => {
    mock.method(console, "log", () => {});
});

afterEach(() => {
    mock.restoreAll();
});

describe("createOrder", () => {
    it("saves the order with the distance from Google", async () => {
        mock.method(distanceService, "getDistance", async () => 7134);
        const create = mock.method(ordersRepository, "create", async () => 12);

        const result = await ordersService.createOrder({
            origin,
            destination,
            idempotencyKey: null,
        });

        assert.deepEqual(result, {
            order: { id: 12, distance: 7134, status: "UNASSIGNED" },
            replayed: false,
        });
        assert.deepEqual(create.mock.calls[0].arguments[0], {
            origin,
            destination,
            distance: 7134,
            idempotencyKey: null,
        });
    });

    it("returns the existing order when the key was used before", async () => {
        const existing = { id: 12, distance: 7134, status: "TAKEN" };
        mock.method(ordersRepository, "findByIdempotencyKey", async () => existing);
        const getDistance = mock.method(distanceService, "getDistance");
        const create = mock.method(ordersRepository, "create");

        const result = await ordersService.createOrder({
            origin,
            destination,
            idempotencyKey: "abc-123",
        });

        assert.deepEqual(result, { order: existing, replayed: true });
        // no second Google call, no second row
        assert.equal(getDistance.mock.callCount(), 0);
        assert.equal(create.mock.callCount(), 0);
    });

    it("returns the winning order when two requests share a key", async () => {
        const winner = { id: 12, distance: 7134, status: "UNASSIGNED" };
        // First lookup finds nothing yet, then the insert loses to the other request.
        const find = mock.method(
            ordersRepository,
            "findByIdempotencyKey",
            async () => (find.mock.callCount() === 0 ? null : winner),
        );
        mock.method(distanceService, "getDistance", async () => 7134);
        mock.method(ordersRepository, "create", async () => null);

        const result = await ordersService.createOrder({
            origin,
            destination,
            idempotencyKey: "abc-123",
        });

        assert.deepEqual(result, { order: winner, replayed: true });
    });

    it("does not save anything when the distance lookup fails", async () => {
        mock.method(distanceService, "getDistance", async () => {
            throw new AppError(502, "Failed to get distance from Google Maps");
        });
        const create = mock.method(ordersRepository, "create", async () => 12);

        await assert.rejects(
            ordersService.createOrder({ origin, destination }),
            { status: 502 },
        );
        assert.equal(create.mock.callCount(), 0);
    });
});

describe("listOrders", () => {
    it("turns page and limit into an offset", async () => {
        const findPage = mock.method(
            ordersRepository,
            "findPage",
            async () => [],
        );

        await ordersService.listOrders({ page: 1, limit: 10, sort: "oldest" });
        await ordersService.listOrders({ page: 3, limit: 10, sort: "newest" });

        assert.deepEqual(findPage.mock.calls[0].arguments[0], {
            limit: 10,
            offset: 0,
            sort: "oldest",
        });
        assert.deepEqual(findPage.mock.calls[1].arguments[0], {
            limit: 10,
            offset: 20,
            sort: "newest",
        });
    });
});

describe("takeOrder", () => {
    it("succeeds when the order was still unassigned", async () => {
        mock.method(ordersRepository, "take", async () => true);
        const exists = mock.method(ordersRepository, "exists");

        await ordersService.takeOrder(5);

        assert.equal(exists.mock.callCount(), 0);
    });

    it("fails with 409 when the order was already taken", async () => {
        mock.method(ordersRepository, "take", async () => false);
        mock.method(ordersRepository, "exists", async () => true);

        await assert.rejects(ordersService.takeOrder(5), { status: 409 });
    });

    it("fails with 404 when the order does not exist", async () => {
        mock.method(ordersRepository, "take", async () => false);
        mock.method(ordersRepository, "exists", async () => false);

        await assert.rejects(ordersService.takeOrder(5), { status: 404 });
    });

    it("turns a request away without MySQL when another one holds the gate", async () => {
        mock.method(takeGate, "claim", async () => "held");
        const take = mock.method(ordersRepository, "take");

        await assert.rejects(ordersService.takeOrder(5), { status: 409 });
        assert.equal(take.mock.callCount(), 0);
    });

    it("keeps the gate closed once MySQL has taken the order", async () => {
        mock.method(takeGate, "claim", async () => "claimed");
        const confirm = mock.method(takeGate, "confirm", async () => {});
        mock.method(ordersRepository, "take", async () => true);

        await ordersService.takeOrder(5);

        assert.deepEqual(confirm.mock.calls[0].arguments, [5]);
    });

    it("reopens the gate when the order does not exist", async () => {
        mock.method(takeGate, "claim", async () => "claimed");
        const release = mock.method(takeGate, "release", async () => {});
        mock.method(ordersRepository, "take", async () => false);
        mock.method(ordersRepository, "exists", async () => false);

        await assert.rejects(ordersService.takeOrder(5), { status: 404 });
        assert.deepEqual(release.mock.calls[0].arguments, [5]);
    });
});
