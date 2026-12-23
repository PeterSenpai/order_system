const mysql = require("mysql2/promise");
const { config } = require("./config");
const { requestTrace } = require("./trace");

const pool = mysql.createPool({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    ssl: { rejectUnauthorized: false },
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
});

const onOneLine = (sql) => sql.replace(/\s+/g, " ").trim();

// Same as pool.execute. When the request is being traced it also notes the
// statement and what it did, so the web page can show it.
const execute = async (sql, params) => {
    const trace = requestTrace.getStore();
    if (!trace) {
        return pool.execute(sql, params);
    }

    const statement = { sql: onOneLine(sql) };
    trace.mysql.push(statement);
    const startedAt = Date.now();

    try {
        const [result, fields] = await pool.execute(sql, params);
        // A SELECT gives back rows, an INSERT or UPDATE says how many changed.
        statement.rows = Array.isArray(result)
            ? result.length
            : result.affectedRows;

        return [result, fields];
    } catch (error) {
        statement.error = error.code;
        throw error;
    } finally {
        statement.ms = Date.now() - startedAt;
    }
};

module.exports = { pool, execute };
