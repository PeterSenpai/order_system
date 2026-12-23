const { createClient } = require("redis");
const { config } = require("./config");
const { requestTrace } = require("./trace");

const COMMAND_TIMEOUT_MS = 200;

// Redis is optional. Without REDIS_URL, or while Redis cannot be reached,
// every command fails straight away and the caller carries on without it.
const client = config.redisUrl
    ? createClient({
          url: config.redisUrl,
          // Fail at once while disconnected instead of queueing commands.
          disableOfflineQueue: true,
          socket: {
              connectTimeout: 1000,
              reconnectStrategy: (retries) => Math.min(retries * 200, 2000),
          },
      })
    : null;

const connect = () => {
    if (!client) {
        console.warn("REDIS_URL is not set, running without Redis");
        return;
    }

    // The client reports an error on every failed reconnect, log it once.
    let down = false;

    client.on("ready", () => {
        down = false;
        console.log("Redis connection OK");
    });
    client.on("error", (error) => {
        if (!down) {
            console.error("Redis connection lost:", error.message);
        }
        down = true;
    });

    // Not awaited: the API starts, and keeps working, without Redis.
    client.connect().catch(() => {});
};

// Sends one command, for example command("SET", "key", "value", "NX").
// Throws when Redis is not available. When the request is being traced it
// also notes the command and its reply, so the web page can show it.
const command = async (...args) => {
    const operation = { command: args.join(" ") };
    requestTrace.getStore()?.redis.push(operation);
    const startedAt = Date.now();

    try {
        if (!client) {
            throw new Error("Redis is not configured");
        }

        operation.reply = await client.sendCommand(args.map(String), {
            timeout: COMMAND_TIMEOUT_MS,
            rejectInFlight: true,
        });

        return operation.reply;
    } catch (error) {
        operation.error = error.message;
        throw error;
    } finally {
        operation.ms = Date.now() - startedAt;
    }
};

module.exports = { connect, command };
