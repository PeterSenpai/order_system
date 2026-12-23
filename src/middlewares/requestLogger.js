const requestLogger = (req, res, next) => {
    const startedAt = Date.now();

    // Add a middleware to log the request information after the response is sent.
    res.on("finish", () => {
        const elapsed = Date.now() - startedAt;
        console.log(
            `${req.method} ${req.originalUrl} ${res.statusCode} (${elapsed} ms)`,
        );
    });

    next();
};

module.exports = { requestLogger };
