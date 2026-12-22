const { AppError } = require("../errors");

// Plain decimal only: no exponent, no leading "+", no surrounding spaces.
// Number() alone would accept "", " 1 ", "1e2" and "0x10".
const DECIMAL_PATTERN = /^-?\d+(\.\d+)?$/;

const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;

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

module.exports = { validateCreateOrder };
