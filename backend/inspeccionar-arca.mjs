import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

try {
  const result = await pool.query(`
    SELECT table_name, column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('clients', 'tax_obligations')
    ORDER BY table_name, ordinal_position
  `);

  console.table(result.rows);
} catch (error) {
  console.error("ERROR:", error.message);
} finally {
  await pool.end();
}
