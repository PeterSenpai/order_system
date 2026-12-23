const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const {
    validateCreateOrder,
    validateListOrders,
    validateTakeOrder,
    validateIdempotencyKey,
} = require("../../../src/validators/orders.validator");

const origin = ["22.3193", "114.1694"];
const destination = ["22.2783", "114.1747"];

// every validation failure should come back as a 400
const assertRejected = (fn) => {
    assert.throws(fn, { name: "AppError", status: 400 });
};

describe("validateCreateOrder", () => {
    it("returns origin and destination as lat/lng", () => {
        assert.deepEqual(validateCreateOrder({ origin, destination }), {
            origin: { lat: "22.3193", lng: "114.1694" },
            destination: { lat: "22.2783", lng: "114.1747" },
        });
    });

    it("accepts the edges of the valid range", () => {
        validateCreateOrder({
            origin: ["90", "180"],
            destination: ["-90", "-180"],
        });
    });

    it("rejects coordinates that are not strings", () => {
        assertRejected(() =>
            validateCreateOrder({ origin: [22.3193, 114.1694], destination }),
        );
    });

    it("rejects anything other than exactly two values", () => {
        assertRejected(() =>
            validateCreateOrder({ origin: ["22.3193"], destination }),
        );
        assertRejected(() =>
            validateCreateOrder({ origin: [...origin, "0"], destination }),
        );
        assertRejected(() => validateCreateOrder({ origin }));
    });

    it("rejects latitude or longitude out of range", () => {
        assertRejected(() =>
            validateCreateOrder({ origin: ["90.1", "114.1694"], destination }),
        );
        assertRejected(() =>
            validateCreateOrder({ origin, destination: ["22.2783", "-180.5"] }),
        );
    });

    it("rejects strings that are not plain decimals", () => {
        for (const value of ["abc", "", " 22.3", "1e2", "0x10"]) {
            assertRejected(() =>
                validateCreateOrder({
                    origin: [value, "114.1694"],
                    destination,
                }),
            );
        }
    });

    it("rejects a body that is not an object", () => {
        assertRejected(() => validateCreateOrder(undefined));
        assertRejected(() => validateCreateOrder([]));
    });
});

describe("validateListOrders", () => {
    it("parses page and limit", () => {
        assert.deepEqual(validateListOrders({ page: "2", limit: "10" }), {
            page: 2,
            limit: 10,
            sort: "oldest",
        });
    });

    it("accepts newest first, rejects any other sort", () => {
        const query = { page: "1", limit: "5" };

        assert.equal(validateListOrders({ ...query, sort: "newest" }).sort, "newest");
        assertRejected(() => validateListOrders({ ...query, sort: "random" }));
    });

    it("caps limit at 100", () => {
        const { limit } = validateListOrders({ page: "1", limit: "5000" });

        assert.equal(limit, 100);
    });

    it("rejects anything that is not a positive integer", () => {
        for (const value of ["0", "-1", "1.5", "abc", "", undefined]) {
            assertRejected(() =>
                validateListOrders({ page: value, limit: "10" }),
            );
            assertRejected(() =>
                validateListOrders({ page: "1", limit: value }),
            );
        }
    });
});

describe("validateIdempotencyKey", () => {
    it("is optional", () => {
        assert.equal(validateIdempotencyKey(undefined), null);
    });

    it("accepts a UUID", () => {
        const key = "3f2a9c1e-8b7d-4e21-9a55-0c1d2e3f4a5b";

        assert.equal(validateIdempotencyKey(key), key);
    });

    it("rejects empty, spaced or over-long keys", () => {
        for (const key of ["", "has space", "k".repeat(256)]) {
            assertRejected(() => validateIdempotencyKey(key));
        }
    });
});

describe("validateTakeOrder", () => {
    it("returns the id as a number", () => {
        assert.deepEqual(validateTakeOrder({ id: "5" }, { status: "TAKEN" }), {
            id: 5,
        });
    });

    it("rejects an id that is not a positive integer", () => {
        for (const id of ["abc", "0", "-1", "1.5"]) {
            assertRejected(() => validateTakeOrder({ id }, { status: "TAKEN" }));
        }
    });

    it("rejects any status other than TAKEN", () => {
        const badBodies = [
            { status: "UNASSIGNED" },
            { status: "taken" },
            {},
            undefined,
        ];

        for (const body of badBodies) {
            assertRejected(() => validateTakeOrder({ id: "5" }, body));
        }
    });
});
