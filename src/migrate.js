const fs = require("node:fs/promises");
const path = require("node:path");
const mysql = require("mysql2/promise");
const { config } = require("./config");

const MIGRATIONS_DIR = path.join(__dirname, "..", "db", "migrations");
const LOCK_NAME = "schema_migrations";
const LOCK_TIMEOUT_SECONDS = 30;

// Runs every .sql file in db/migrations that this database has not seen yet,
// in file name order, and remembers each one in schema_migrations.
const runMigrations = async (connection) => {
    await connection.query(
        `CREATE TABLE IF NOT EXISTS schema_migrations (
            version    VARCHAR(255) NOT NULL PRIMARY KEY,
            applied_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
        )`,
    );

    const [rows] = await connection.query(
        "SELECT version FROM schema_migrations",
    );
    const applied = new Set(rows.map((row) => row.version));

    const files = (await fs.readdir(MIGRATIONS_DIR))
        .filter((file) => file.endsWith(".sql"))
        .sort();

    for (const file of files) {
        if (applied.has(file)) {
            continue;
        }

        const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), "utf8");
        await connection.query(sql);
        await connection.query(
            "INSERT INTO schema_migrations (version) VALUES (?)",
            [file],
        );
        console.log(`Applied migration ${file}`);
    }
};

const migrate = async () => {
    // Own connection: a migration file may hold several statements, which the
    // pool used for requests does not allow.
    const connection = await mysql.createConnection({
        host: config.db.host,
        port: config.db.port,
        user: config.db.user,
        password: config.db.password,
        database: config.db.database,
        ssl: { rejectUnauthorized: false },
        multipleStatements: true,
    });

    try {
        // If several app instances start together, only one migrates at a time.
        const [[lock]] = await connection.query(
            "SELECT GET_LOCK(?, ?) AS acquired",
            [LOCK_NAME, LOCK_TIMEOUT_SECONDS],
        );
        if (lock.acquired !== 1) {
            throw new Error("Timed out waiting for the migration lock");
        }

        await runMigrations(connection);
    } finally {
        // Closing the connection also releases the lock.
        await connection.end();
    }
};

module.exports = { migrate, runMigrations };
