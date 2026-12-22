const { AppError } = require("../errors");

// Express recognises error middleware by its four parameters,
// so `next` must stay in the signature even when unused.
const errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    if (err instanceof AppError) {
        return res.status(err.status).json({ error: err.message });
    }

    if (err.type === "entity.parse.failed") {
        return res
            .status(400)
            .json({ error: "Request body is not valid JSON" });
    }

    // Other client errors raised by Express itself,
    // e.g. body too large or malformed URL encoding.
    if (err.status >= 400 && err.status < 500) {
        return res.status(err.status).json({ error: err.message });
    }

    console.error("Unhandled error:", err);
    return res.status(500).json({ error: "Internal server error" });
};

module.exports = { errorHandler };
