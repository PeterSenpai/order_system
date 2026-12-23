const redis = require("../redis");

// A claim that is never confirmed (the request crashed) frees itself.
const CLAIM_SECONDS = 10;
const TAKEN_SECONDS = 24 * 60 * 60;

const key = (id) => `order:${id}:taken`;

// Lets one request per order through. Returns:
//   "claimed"      this request is first and may go on to MySQL
//   "held"         another request got there first
//   "unavailable"  Redis cannot be reached, do not rely on the gate
const claim = async (id) => {
    try {
        // NX: only set the key if it does not exist yet. Redis runs commands
        // one at a time, so exactly one request gets "OK".
        const reply = await redis.command(
            "SET",
            key(id),
            "claiming",
            "NX",
            "EX",
            CLAIM_SECONDS,
        );

        return reply === "OK" ? "claimed" : "held";
    } catch (error) {
        return "unavailable";
    }
};

// MySQL says the order is taken: keep turning later requests away.
const confirm = async (id) => {
    try {
        await redis.command("SET", key(id), "taken", "EX", TAKEN_SECONDS);
    } catch (error) {
        // The claim expires by itself and MySQL still has the truth.
    }
};

// The order was not taken after all: let other requests try.
const release = async (id) => {
    try {
        await redis.command("DEL", key(id));
    } catch (error) {
        // Same as above.
    }
};

module.exports = { claim, confirm, release };
