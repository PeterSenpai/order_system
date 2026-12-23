const express = require("express");
const healthRoutes = require("./routes/health.routes");
const ordersRoutes = require("./routes/orders.routes");
const { requestLogger } = require("./middlewares/requestLogger");
const { notFound } = require("./middlewares/notFound");
const { errorHandler } = require("./middlewares/errorHandler");

const app = express();

// Before the logger: Docker polls /health every few seconds.
app.use("/health", healthRoutes);

app.use(requestLogger);
app.use(express.json());

app.use("/orders", ordersRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = { app };
