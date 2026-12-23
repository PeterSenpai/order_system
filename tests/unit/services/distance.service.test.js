require("../../setup");

const { describe, it, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const { config } = require("../../../src/config");
const { getDistance } = require("../../../src/services/distance.service");

const origin = { lat: "22.3193", lng: "114.1694" };
const destination = { lat: "22.2783", lng: "114.1747" };

// Fake Google's reply so the tests never call the real API.
const mockGoogle = (status, body) =>
    mock.method(globalThis, "fetch", async () =>
        Response.json(body, { status }),
    );

describe("getDistance", () => {
    beforeEach(() => {
        mock.method(console, "log", () => {});
        mock.method(console, "warn", () => {});
        mock.method(console, "error", () => {});
    });

    afterEach(() => {
        mock.restoreAll();
    });

    it("returns the route distance in meters", async () => {
        const fetchMock = mockGoogle(200, {
            routes: [{ distanceMeters: 7134 }],
        });

        const distance = await getDistance(origin, destination);

        assert.equal(distance, 7134);

        const [, options] = fetchMock.mock.calls[0].arguments;
        const body = JSON.parse(options.body);
        assert.equal(options.headers["X-Goog-Api-Key"], "test-key");
        assert.deepEqual(body.origin.location.latLng, {
            latitude: 22.3193,
            longitude: 114.1694,
        });
    });

    it("returns 0 when origin and destination are the same", async () => {
        // Google leaves distanceMeters out in this case
        mockGoogle(200, { routes: [{}] });

        assert.equal(await getDistance(origin, origin), 0);
    });

    it("fails with 422 when there is no route", async () => {
        mockGoogle(200, {});

        await assert.rejects(getDistance(origin, destination), { status: 422 });
    });

    it("fails with 502 when Google returns an error", async () => {
        mockGoogle(403, { error: { message: "API key not valid" } });

        await assert.rejects(getDistance(origin, destination), { status: 502 });
    });

    it("fails with 502 when Google cannot be reached", async () => {
        mock.method(globalThis, "fetch", async () => {
            throw new TypeError("fetch failed");
        });

        await assert.rejects(getDistance(origin, destination), { status: 502 });
    });

    it("returns a fake distance when the API key is missing", async (t) => {
        const fetchMock = mockGoogle(200, {});
        const key = config.googleMapsApiKey;
        config.googleMapsApiKey = "";
        t.after(() => {
            config.googleMapsApiKey = key;
        });

        assert.equal(await getDistance(origin, destination), 1000);
        assert.equal(fetchMock.mock.callCount(), 0);
    });
});
