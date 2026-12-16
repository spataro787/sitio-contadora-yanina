import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

try {
  const result = await pool.query(`
    SELECT version, applied_at
    FROM schema_migrations
    ORDER BY version
  `);

  console.table(result.rows);
} catch (error) {
  console.error("ERROR:", error.message);
} finally {
  await pool.end();
}
