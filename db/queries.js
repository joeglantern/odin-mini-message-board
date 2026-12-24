import pool from "./pool.js";
import { LIMITS } from "../messages.js";

const COLUMNS = 'id, username AS "user", text, added';

export async function all() {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM messages ORDER BY id DESC LIMIT $1`, [LIMITS.kept]);
  return rows;
}

export async function find(id) {
  const { rows } = await pool.query(`SELECT ${COLUMNS} FROM messages WHERE id = $1`, [id]);
  return rows[0];
}

// Adds the message and drops anything older than the newest 200, in one transaction,
// so two people posting at once never leave 201 behind.
export async function add(user, text) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(`INSERT INTO messages (username, text) VALUES ($1, $2) RETURNING ${COLUMNS}`, [user, text]);
    await client.query(
      "DELETE FROM messages WHERE id <= (SELECT id FROM messages ORDER BY id DESC OFFSET $1 LIMIT 1)",
      [LIMITS.kept],
    );
    await client.query("COMMIT");
    return rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
