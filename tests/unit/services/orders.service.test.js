require("../../setup");

const { describe, it, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const { AppError } = require("../../../src/errors");
const ordersService = require("../../../src/services/orders.service");
const ordersRepository = require("../../../src/repositories/orders.repository");
const distanceService = require("../../../src/services/distance.service");

const origin = { lat: "22.3193", lng: "114.1694" };
const destination = { lat: "22.2783", lng: "114.1747" };

afterEach(() => {
    mock.restoreAll();
});

describe("createOrder", () => {
    it("saves the order with the distance from Google", async () => {
        mock.method(distanceService, "getDistance", async () => 7134);
        const create = mock.method(ordersRepository, "create", async () => 12);

        const order = await ordersService.createOrder({ origin, destination });

        assert.deepEqual(order, {
            id: 12,
            distance: 7134,
            status: "UNASSIGNED",
        });
        assert.deepEqual(create.mock.calls[0].arguments[0], {
            origin,
            destination,
            distance: 7134,
        });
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

        await ordersService.listOrders({ page: 1, limit: 10 });
        await ordersService.listOrders({ page: 3, limit: 10 });

        assert.deepEqual(findPage.mock.calls[0].arguments[0], {
            limit: 10,
            offset: 0,
        });
        assert.deepEqual(findPage.mock.calls[1].arguments[0], {
            limit: 10,
            offset: 20,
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
});
