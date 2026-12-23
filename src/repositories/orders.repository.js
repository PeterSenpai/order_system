const { pool } = require("../db");
const { ORDER_STATUS } = require("../constants");

// Returns the new order id, or null when the idempotency key is already used.
const create = async ({
    origin,
    destination,
    distance,
    idempotencyKey = null,
}) => {
    // keep it simple by using raw SQL instead of an ORM for now, since we only have one table and one query
    // TODO: switch to an ORM like Sequelize or TypeORM if it's needed in the future
    try {
        const [result] = await pool.execute(
            `INSERT INTO orders
                (origin_lat, origin_lng, destination_lat, destination_lng,
                 distance, idempotency_key)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                origin.lat,
                origin.lng,
                destination.lat,
                destination.lng,
                distance,
                idempotencyKey,
            ],
        );

        return result.insertId;
    } catch (error) {
        // The unique index on idempotency_key rejected the row: another
        // request with the same key saved its order first.
        if (error.code === "ER_DUP_ENTRY") {
            return null;
        }
        throw error;
    }
};

const findByIdempotencyKey = async (idempotencyKey) => {
    const [rows] = await pool.execute(
        `SELECT id, distance, status
         FROM orders
         WHERE idempotency_key = ?`,
        [idempotencyKey],
    );

    return rows[0] || null;
};

const findPage = async ({ limit, offset }) => {
    const [rows] = await pool.execute(
        `SELECT id, distance, status
         FROM orders
         ORDER BY id
         LIMIT ? OFFSET ?`,
        [String(limit), String(offset)],
    );

    return rows;
};

const take = async (id) => {
    // The statement is atomic, this solves race conditions, only one can win.
    const [result] = await pool.execute(
        `UPDATE orders
         SET status = ?
         WHERE id = ? AND status = ?`,
        [ORDER_STATUS.TAKEN, id, ORDER_STATUS.UNASSIGNED],
    );

    return result.affectedRows === 1;
};

const exists = async (id) => {
    const [rows] = await pool.execute(
        "SELECT 1 FROM orders WHERE id = ? LIMIT 1",
        [id],
    );

    return rows.length > 0;
};

module.exports = { create, findByIdempotencyKey, findPage, take, exists };
