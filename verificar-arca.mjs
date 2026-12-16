import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

try {
  const db = await pool.query("SELECT current_database() AS database");
  const result = await pool.query(`
    SELECT version, checksum, applied_at
    FROM schema_migrations
    WHERE version IN (
      '007_tax_due_data_suggestions.sql',
      '008_tax_due_date_suggestion_events.sql'
    )
    ORDER BY version
  `);

  console.log("Base:", db.rows[0].database);
  console.table(result.rows);
} catch (error) {
  console.error("ERROR:", error.message);
} finally {
  await pool.end();
}
