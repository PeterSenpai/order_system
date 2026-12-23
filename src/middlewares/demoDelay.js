const { config } = require("../config");

const MAX_DELAY_MS = 5000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Demo only: the web page can ask for a slow response to show what happens
// when a client sends the same request again. Off unless DEMO_MODE=true.
const demoDelay = async (req, res, next) => {
    const delay = Number(req.get("X-Demo-Delay"));

    if (config.demoMode && delay > 0) {
        await wait(Math.min(delay, MAX_DELAY_MS));
    }

    next();
};

module.exports = { demoDelay };
