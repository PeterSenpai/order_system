const { config } = require("../config");
const { requestTrace } = require("../trace");

// Demo only: collects what a request does in MySQL and Redis and returns it
// in a response header, so the web page can show it next to each API call.
// Off unless DEMO_MODE=true.
const demoTrace = (req, res, next) => {
    if (!config.demoMode) {
        next();
        return;
    }

    const trace = { mysql: [], redis: [] };

    const sendJson = res.json.bind(res);
    res.json = (body) => {
        // A header value has to be plain ASCII.
        const value = JSON.stringify(trace).replace(/[^\x20-\x7E]/g, "?");
        res.set("X-Demo-Trace", value);
        return sendJson(body);
    };

    // Everything the request does from here on sees this trace.
    requestTrace.run(trace, next);
};

module.exports = { demoTrace };
