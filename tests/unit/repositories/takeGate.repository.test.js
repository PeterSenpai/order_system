require("../../setup");

const { describe, it, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const redis = require("../../../src/redis");
const takeGate = require("../../../src/repositories/takeGate.repository");

afterEach(() => {
    mock.restoreAll();
});

describe("take gate", () => {
    it("claims an order with SET NX, so only the first request gets it", async () => {
        const command = mock.method(redis, "command", async () => "OK");

        assert.equal(await takeGate.claim(5), "claimed");
        assert.deepEqual(command.mock.calls[0].arguments, [
            "SET",
            "order:5:taken",
            "claiming",
            "NX",
            "EX",
            10,
        ]);
    });

    it("reports held when the key already exists", async () => {
        mock.method(redis, "command", async () => null);

        assert.equal(await takeGate.claim(5), "held");
    });

    it("reports unavailable when Redis cannot be reached", async () => {
        mock.method(redis, "command", async () => {
            throw new Error("The client is closed");
        });

        assert.equal(await takeGate.claim(5), "unavailable");
        // these must not throw either
        await takeGate.confirm(5);
        await takeGate.release(5);
    });
});
