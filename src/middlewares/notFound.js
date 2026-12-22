const { AppError } = require("../errors");

const notFound = (req, res, next) => {
    next(new AppError(404, "Route not found"));
};

module.exports = { notFound };
