const express = require("express");
const healthRoutes = require("./routes/health.routes");
const ordersRoutes = require("./routes/orders.routes");
const { notFound } = require("./middlewares/notFound");
const { errorHandler } = require("./middlewares/errorHandler");

const app = express();

app.use(express.json());

app.use("/health", healthRoutes);
app.use("/orders", ordersRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = { app };
