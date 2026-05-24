/**
 * Initialize schema on your local PostgreSQL (pgAdmin / installed PG).
 * Usage:
 *   node scripts/initLocalDb.js
 *   node scripts/initLocalDb.js --reset   (drops all tables and rebuilds)
 *
 * Set connection in server/.env as DATABASE_URL
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const RESET = process.argv.includes('--reset');
const dbUrl = process.env.DATABASE_URL;

if (!dbUrl) {
  console.error('DATABASE_URL missing in server/.env');
  process.exit(1);
}

const dbFiles = [
  '../../database/schema.sql',
  '../../database/triggers.sql',
  '../../database/stored_procedures.sql',
  '../../database/views.sql',
  '../../database/seed.sql',
];

async function ensureDatabase(adminUrl, dbName) {
  const baseUrl = adminUrl.replace(/\/[^/]*$/, '/postgres');
  const client = new Client({ connectionString: baseUrl });
  await client.connect();
  const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  if (!exists.rows[0]) {
    await client.query(`CREATE DATABASE ${dbName}`);
    console.log(`Created database: ${dbName}`);
  }
  await client.end();
}

async function main() {
  const match = dbUrl.match(/\/([^/?]+)(\?|$)/);
  const dbName = match ? match[1] : 'recruitment_db';

  console.log('Target:', dbUrl.replace(/:[^:@]+@/, ':****@'));

  try {
    await ensureDatabase(dbUrl, dbName);
  } catch (e) {
    console.warn('Could not create database (may already exist):', e.message);
  }

  const client = new Client({ connectionString: dbUrl });
  await client.connect();
  console.log('Connected to local PostgreSQL.\n');

  if (RESET) {
    console.log('Resetting schema (DROP public CASCADE)...');
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public; GRANT ALL ON SCHEMA public TO public;');
  } else {
    const hasRoles = await client.query(
      `SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='roles'`
    );
    if (hasRoles.rows[0]) {
      console.log('Schema already exists (roles table found). Use --reset to rebuild.');
      await client.end();
      return;
    }
    console.log('Applying full schema (existing tables may conflict — use --reset if errors)...');
  }

  for (const file of dbFiles) {
    const sqlPath = path.join(__dirname, file);
    const sql = fs.readFileSync(sqlPath, 'utf8');
    console.log(`  Running ${path.basename(sqlPath)}...`);
    await client.query(sql);
  }

  const counts = await client.query(`
    SELECT 'users' AS t, COUNT(*)::int AS c FROM users
    UNION ALL SELECT 'roles', COUNT(*)::int FROM roles
    UNION ALL SELECT 'jobs', COUNT(*)::int FROM jobs
    UNION ALL SELECT 'resumes', COUNT(*)::int FROM resumes
  `);
  console.log('\nTable counts:');
  counts.rows.forEach((r) => console.log(`  ${r.t}: ${r.c}`));

  await client.end();
  console.log('\nLocal database ready.');
}

main().catch((err) => {
  console.error('\nFailed:', err.message);
  if (err.message.includes('authentication')) {
    console.error('\nFix password in server/.env DATABASE_URL');
    console.error('Run: node scripts/detectDb.js YOUR_PASSWORD');
  }
  process.exit(1);
});
