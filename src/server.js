const { config } = require("./config");
const { pool } = require("./db");
const { migrate } = require("./migrate");
const redis = require("./redis");
const { app } = require("./app");

const main = async () => {
    // Connect to DB
    await pool.query("SELECT 1");
    console.log("Database connection OK");

    await migrate();
    console.log("Database schema is up to date");

    redis.connect();

    app.listen(config.port, (error) => {
        if (error) {
            console.error("Failed to listen:", error);
            process.exit(1);
        }
        console.log(`Listening on port ${config.port}`);
    });
};

main().catch((error) => {
    console.error("Failed to start server:", error);
    process.exit(1);
});
