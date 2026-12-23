const express = require("express");
const cors = require("cors");
const { config } = require("./config");
const healthRoutes = require("./routes/health.routes");
const ordersRoutes = require("./routes/orders.routes");
const { requestLogger } = require("./middlewares/requestLogger");
const { demoDelay } = require("./middlewares/demoDelay");
const { demoTrace } = require("./middlewares/demoTrace");
const { notFound } = require("./middlewares/notFound");
const { errorHandler } = require("./middlewares/errorHandler");

const app = express();

// Lets the web frontend, served from another origin, call the API.
app.use(
    cors({
        origin: config.corsOrigin,
        // Browsers hide custom response headers unless they are listed here.
        exposedHeaders: ["Idempotent-Replayed", "X-Demo-Trace"],
    }),
);

// Before the logger: Docker polls /health every few seconds.
app.use("/health", healthRoutes);

app.use(requestLogger);
app.use(demoDelay);
app.use(express.json());
// After the body is read, so the trace covers the whole route handler.
app.use(demoTrace);

app.use("/orders", ordersRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = { app };
