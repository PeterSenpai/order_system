const { createApp } = require("./app");
const { loadConfig } = require("./config");
const { createPool } = require("./db");

const main = async () => {
    // Connect to DB
    const config = loadConfig();
    const pool = createPool(config.db);
    await pool.query("SELECT 1");
    console.log("Database connection OK");

    const app = createApp();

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
