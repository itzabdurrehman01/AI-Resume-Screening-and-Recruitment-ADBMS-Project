/**
 * Detect local PostgreSQL and test connection.
 * Run: node scripts/detectDb.js [password]
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Client } = require('pg');

const password = process.argv[2] || process.env.PG_PASSWORD || 'postgres';

const candidates = [
  { label: 'PostgreSQL 16 (port 5432)', url: `postgresql://postgres:${encodeURIComponent(password)}@localhost:5432/postgres` },
  { label: 'PostgreSQL 18 (port 5433)', url: `postgresql://postgres:${encodeURIComponent(password)}@localhost:5433/postgres` },
  { label: 'Embedded (port 15432)', url: `postgresql://postgres:${encodeURIComponent(password)}@localhost:15432/postgres` },
];

async function test({ label, url }) {
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 4000 });
  try {
    await client.connect();
    const ver = await client.query('SELECT version()');
    const dbs = await client.query(`SELECT datname FROM pg_database WHERE datistemplate = false ORDER BY datname`);
    await client.end();
    return { ok: true, label, version: ver.rows[0].version.split(',')[0], databases: dbs.rows.map((r) => r.datname) };
  } catch (err) {
    try { await client.end(); } catch { /* ignore */ }
    return { ok: false, label, error: err.message };
  }
}

async function main() {
  console.log('Testing PostgreSQL connections...\n');
  for (const c of candidates) {
    const r = await test(c);
    if (r.ok) {
      console.log(`✓ ${r.label}`);
      console.log(`  ${r.version}`);
      console.log(`  Databases: ${r.databases.join(', ')}\n`);
    } else {
      console.log(`✗ ${r.label}`);
      console.log(`  ${r.error}\n`);
    }
  }
}

main();
