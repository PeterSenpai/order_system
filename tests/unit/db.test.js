require("../setup");

const { describe, it, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const db = require("../../src/db");
const { requestTrace } = require("../../src/trace");

afterEach(() => {
    mock.restoreAll();
});

describe("db.execute", () => {
    it("notes each statement of a traced request", async () => {
        mock.method(db.pool, "execute", async (sql) =>
            sql.startsWith("SELECT") ? [[{ id: 1 }, { id: 2 }]] : [{ affectedRows: 1 }],
        );
        const trace = { mysql: [], redis: [] };

        await requestTrace.run(trace, async () => {
            await db.execute("SELECT id\n   FROM orders");
            await db.execute("UPDATE orders SET status = ?", ["TAKEN"]);
        });

        assert.deepEqual(
            trace.mysql.map(({ sql, rows }) => ({ sql, rows })),
            [
                { sql: "SELECT id FROM orders", rows: 2 },
                { sql: "UPDATE orders SET status = ?", rows: 1 },
            ],
        );
    });

    it("notes a rejected statement and still throws", async () => {
        mock.method(db.pool, "execute", async () => {
            const error = new Error("Duplicate entry");
            error.code = "ER_DUP_ENTRY";
            throw error;
        });
        const trace = { mysql: [], redis: [] };

        await assert.rejects(
            requestTrace.run(trace, () =>
                db.execute("INSERT INTO orders VALUES (?)", [1]),
            ),
            { code: "ER_DUP_ENTRY" },
        );

        assert.equal(trace.mysql[0].error, "ER_DUP_ENTRY");
    });
});
