import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

try {
  const types = await pool.query(`
    SELECT t.typname, e.enumlabel
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname IN ('tax_due_date_suggestion_status', 'tax_obligation_frequency')
    ORDER BY t.typname, e.enumsortorder
  `);

  const admins = await pool.query(`
    SELECT column_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'admin_users'
    ORDER BY ordinal_position
  `);

  const suggestions = await pool.query(`
    SELECT status, COUNT(*)::int AS total
    FROM tax_due_date_suggestions
    GROUP BY status
    ORDER BY status
  `);

  console.log("TIPOS Y ESTADOS:");
  console.table(types.rows);
  console.log("ESTRUCTURA DE ADMINISTRADORES:");
  console.table(admins.rows);
  console.log("SUGERENCIAS EXISTENTES:");
  console.table(suggestions.rows);
} finally {
  await pool.end();
}
