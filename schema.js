import pg from 'pg';
const { Client } = pg;

/**
 * Fetches the full schema from a PostgreSQL database URL.
 * Returns: { tables, columns, indexes, foreignKeys, enums }
 */
export async function fetchSchema(dbUrl) {
  // pg's connection string parser ignores our ssl object when sslmode is in the URL.
  // Work around by stripping sslmode from the URL and passing ssl config directly.
  const url = new URL(dbUrl);
  const needsSsl = url.searchParams.has('sslmode') || url.searchParams.has('ssl');
  url.searchParams.delete('sslmode');
  url.searchParams.delete('ssl');
  url.searchParams.delete('channel_binding');

  const client = new Client({
    connectionString: url.toString(),
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  });
  await client.connect();

  try {
    const [tables, columns, indexes, foreignKeys, enums] = await Promise.all([
      fetchTables(client),
      fetchColumns(client),
      fetchIndexes(client),
      fetchForeignKeys(client),
      fetchEnums(client),
    ]);

    return { tables, columns, indexes, foreignKeys, enums };
  } finally {
    await client.end();
  }
}

async function fetchTables(client) {
  const { rows } = await client.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
    ORDER BY table_name
  `);
  return rows.map(r => r.table_name);
}

async function fetchColumns(client) {
  const { rows } = await client.query(`
    SELECT
      c.table_name,
      c.column_name,
      c.data_type,
      c.udt_name,
      c.character_maximum_length,
      c.numeric_precision,
      c.numeric_scale,
      c.is_nullable,
      c.column_default,
      c.ordinal_position
    FROM information_schema.columns c
    JOIN information_schema.tables t
      ON c.table_name = t.table_name AND c.table_schema = t.table_schema
    WHERE c.table_schema = 'public'
      AND t.table_type = 'BASE TABLE'
    ORDER BY c.table_name, c.ordinal_position
  `);

  // Group by table
  const byTable = {};
  for (const row of rows) {
    if (!byTable[row.table_name]) byTable[row.table_name] = {};
    byTable[row.table_name][row.column_name] = {
      type: row.udt_name || row.data_type,
      nullable: row.is_nullable === 'YES',
      default: row.column_default,
      maxLength: row.character_maximum_length,
      precision: row.numeric_precision,
      scale: row.numeric_scale,
      position: row.ordinal_position,
    };
  }
  return byTable;
}

async function fetchIndexes(client) {
  const { rows } = await client.query(`
    SELECT
      t.relname AS table_name,
      i.relname AS index_name,
      ix.indisunique AS is_unique,
      ix.indisprimary AS is_primary,
      array_agg(a.attname ORDER BY array_position(ix.indkey, a.attnum)) AS columns
    FROM pg_class t
    JOIN pg_index ix ON t.oid = ix.indrelid
    JOIN pg_class i ON i.oid = ix.indexrelid
    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(ix.indkey)
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relkind = 'r'
    GROUP BY t.relname, i.relname, ix.indisunique, ix.indisprimary
    ORDER BY t.relname, i.relname
  `);

  const byTable = {};
  for (const row of rows) {
    if (!byTable[row.table_name]) byTable[row.table_name] = {};
    byTable[row.table_name][row.index_name] = {
      unique: row.is_unique,
      primary: row.is_primary,
      columns: row.columns,
    };
  }
  return byTable;
}

async function fetchForeignKeys(client) {
  const { rows } = await client.query(`
    SELECT
      tc.table_name,
      kcu.column_name,
      tc.constraint_name,
      ccu.table_name AS foreign_table,
      ccu.column_name AS foreign_column,
      rc.update_rule,
      rc.delete_rule
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
    JOIN information_schema.referential_constraints rc
      ON tc.constraint_name = rc.constraint_name AND tc.table_schema = rc.constraint_schema
    JOIN information_schema.constraint_column_usage ccu
      ON ccu.constraint_name = rc.unique_constraint_name AND ccu.table_schema = rc.unique_constraint_schema
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND tc.table_schema = 'public'
    ORDER BY tc.table_name, tc.constraint_name
  `);

  const byTable = {};
  for (const row of rows) {
    if (!byTable[row.table_name]) byTable[row.table_name] = {};
    byTable[row.table_name][row.constraint_name] = {
      column: row.column_name,
      references: `${row.foreign_table}(${row.foreign_column})`,
      onUpdate: row.update_rule,
      onDelete: row.delete_rule,
    };
  }
  return byTable;
}

async function fetchEnums(client) {
  const { rows } = await client.query(`
    SELECT
      t.typname AS enum_name,
      array_agg(e.enumlabel ORDER BY e.enumsortorder) AS values
    FROM pg_type t
    JOIN pg_enum e ON t.oid = e.enumtypid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
    GROUP BY t.typname
    ORDER BY t.typname
  `);

  const enums = {};
  for (const row of rows) {
    // Normalize: pg returns array_agg as a JS array, but some drivers return a
    // Postgres array string like "{val1,val2}" — handle both.
    const vals = Array.isArray(row.values)
      ? row.values
      : String(row.values).replace(/^{|}$/g, '').split(',').map(v => v.trim()).filter(Boolean);
    enums[row.enum_name] = vals;
  }
  return enums;
}
