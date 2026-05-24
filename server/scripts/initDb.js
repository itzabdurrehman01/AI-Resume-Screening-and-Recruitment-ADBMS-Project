require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');

const dbFiles = [
  '../../database/schema.sql',
  '../../database/triggers.sql',
  '../../database/stored_procedures.sql',
  '../../database/views.sql',
  '../../database/seed.sql',
];

async function run() {
  const client = await pool.connect();
  try {
    for (const file of dbFiles) {
      const sqlPath = path.join(__dirname, file);
      const sql = fs.readFileSync(sqlPath, 'utf8');
      console.log(`Running ${path.basename(sqlPath)}...`);
      await client.query(sql);
      console.log(`  Done: ${path.basename(sqlPath)}`);
    }
    console.log('\nDatabase initialized successfully.');
  } catch (err) {
    console.error('Init failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

run();
