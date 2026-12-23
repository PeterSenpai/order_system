require("../setup");

const { describe, it, beforeEach, afterEach, mock } = require("node:test");
const assert = require("node:assert/strict");

const { runMigrations } = require("../../src/migrate");

// A connection that records every query and reports these versions as applied.
const fakeConnection = (appliedVersions) => {
    const queries = [];

    return {
        queries,
        query: async (sql, params) => {
            queries.push({ sql, params });
            if (sql.startsWith("SELECT version")) {
                return [appliedVersions.map((version) => ({ version }))];
            }
            return [[]];
        },
    };
};

const recorded = (connection) =>
    connection.queries
        .filter(({ sql }) => sql.startsWith("INSERT INTO schema_migrations"))
        .map(({ params }) => params[0]);

describe("runMigrations", () => {
    beforeEach(() => {
        mock.method(console, "log", () => {});
    });

    afterEach(() => {
        mock.restoreAll();
    });

    it("applies every migration to a new database, in order", async () => {
        const connection = fakeConnection([]);

        await runMigrations(connection);

        assert.deepEqual(recorded(connection), [
            "001_create_orders.sql",
            "002_add_idempotency_key.sql",
        ]);
    });

    it("skips migrations that were already applied", async () => {
        const connection = fakeConnection(["001_create_orders.sql"]);

        await runMigrations(connection);

        assert.deepEqual(recorded(connection), ["002_add_idempotency_key.sql"]);
    });
});
