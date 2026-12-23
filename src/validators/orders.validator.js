const { AppError } = require("../errors");
const { ORDER_STATUS } = require("../constants");

// Plain decimal only: no exponent, no leading "+", no surrounding spaces.
// Number() alone would accept "", " 1 ", "1e2" and "0x10".
const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/;

const INTEGER_PATTERN = /^\d+$/;
const IDEMPOTENCY_KEY_PATTERN = /^[\x21-\x7E]{1,255}$/;

const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;
const MAX_LIMIT = 100;
const SORT_ORDERS = ["oldest", "newest"];

const isPlainObject = (value) =>
    typeof value === "object" && value !== null && !Array.isArray(value);

const assertCoordinate = (value, label, limit) => {
    if (!DECIMAL_PATTERN.test(value)) {
        throw new AppError(400, `${label} must be a decimal number string`);
    }

    const number = Number(value);
    if (number < -limit || number > limit) {
        throw new AppError(
            400,
            `${label} must be between -${limit} and ${limit}`,
        );
    }
};

const parsePoint = (value, field) => {
    const isPairOfStrings =
        Array.isArray(value) &&
        value.length === 2 &&
        value.every((item) => typeof item === "string");

    if (!isPairOfStrings) {
        throw new AppError(
            400,
            `${field} must be an array of exactly two strings: [latitude, longitude]`,
        );
    }

    const [lat, lng] = value;
    assertCoordinate(lat, `${field} latitude`, MAX_LATITUDE);
    assertCoordinate(lng, `${field} longitude`, MAX_LONGITUDE);

    return { lat, lng };
};

const validateCreateOrder = (body) => {
    if (!isPlainObject(body)) {
        throw new AppError(400, "Request body must be a JSON object");
    }

    return {
        origin: parsePoint(body.origin, "origin"),
        destination: parsePoint(body.destination, "destination"),
    };
};

const parsePositiveInteger = (value, name) => {
    const number =
        typeof value === "string" && INTEGER_PATTERN.test(value)
            ? Number(value)
            : NaN;

    if (!Number.isSafeInteger(number) || number < 1) {
        throw new AppError(400, `${name} must be a positive integer`);
    }

    return number;
};

const validateListOrders = (query) => {
    const page = parsePositiveInteger(query.page, "page");
    const limit = parsePositiveInteger(query.limit, "limit");

    // Optional. Left out, the list is oldest first.
    const sort = query.sort === undefined ? "oldest" : query.sort;
    if (!SORT_ORDERS.includes(sort)) {
        throw new AppError(400, 'sort must be "oldest" or "newest"');
    }

    return { page, limit: Math.min(limit, MAX_LIMIT), sort };
};

const validateTakeOrder = (params, body) => {
    const id = parsePositiveInteger(params.id, "id");

    if (!isPlainObject(body)) {
        throw new AppError(400, "Request body must be a JSON object");
    }

    if (body.status !== ORDER_STATUS.TAKEN) {
        throw new AppError(400, `status must be "${ORDER_STATUS.TAKEN}"`);
    }

    return { id };
};

// The header is optional. When sent it must be 1 to 255 visible ASCII
// characters, which is what the column stores.
const validateIdempotencyKey = (value) => {
    if (value === undefined) {
        return null;
    }

    if (!IDEMPOTENCY_KEY_PATTERN.test(value)) {
        throw new AppError(
            400,
            "Idempotency-Key must be 1 to 255 characters without spaces",
        );
    }

    return value;
};

module.exports = {
    validateCreateOrder,
    validateListOrders,
    validateTakeOrder,
    validateIdempotencyKey,
};
