require("../../setup");

const { describe, it, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const { config } = require("../../../src/config");
const { demoDelay } = require("../../../src/middlewares/demoDelay");

const requestWithDelay = (value) => ({ get: () => value });

// Run timers straight away and remember how long each one asked for.
const mockTimers = () =>
    mock.method(globalThis, "setTimeout", (callback) => callback());

describe("demoDelay", () => {
    afterEach(() => {
        mock.restoreAll();
        config.demoMode = false;
    });

    it("waits as long as the request asks, up to 5 seconds", async () => {
        config.demoMode = true;
        const timer = mockTimers();
        const next = mock.fn();

        await demoDelay(requestWithDelay("3000"), {}, next);
        await demoDelay(requestWithDelay("60000"), {}, next);

        assert.equal(timer.mock.calls[0].arguments[1], 3000);
        assert.equal(timer.mock.calls[1].arguments[1], 5000);
        assert.equal(next.mock.callCount(), 2);
    });

    it("does nothing outside demo mode", async () => {
        const timer = mockTimers();
        const next = mock.fn();

        await demoDelay(requestWithDelay("3000"), {}, next);

        assert.equal(timer.mock.callCount(), 0);
        assert.equal(next.mock.callCount(), 1);
    });
});
