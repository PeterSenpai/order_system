const { AsyncLocalStorage } = require("node:async_hooks");

// Demo only: what the current request has done in MySQL and Redis so far,
// as { mysql: [], redis: [] }. The demoTrace middleware starts one per
// request, otherwise there is none.
const requestTrace = new AsyncLocalStorage();

module.exports = { requestTrace };
