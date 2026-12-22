const express = require("express");

const createApp = () => {
    const app = express();

    app.use(express.json());

    app.get("/health", (req, res) => {
        res.json({ status: "ok" });
    });

    return app;
};

module.exports = { createApp };
