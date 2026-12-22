const { pool } = require("../db");

const create = async ({ origin, destination, distance }) => {
    // keep it simple by using raw SQL instead of an ORM for now, since we only have one table and one query
    // TODO: switch to an ORM like Sequelize or TypeORM if it's needed in the future
    const [result] = await pool.execute(
        `INSERT INTO orders
            (origin_lat, origin_lng, destination_lat, destination_lng, distance)
         VALUES (?, ?, ?, ?, ?)`,
        [origin.lat, origin.lng, destination.lat, destination.lng, distance],
    );

    return result.insertId;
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

module.exports = { create, findPage };
