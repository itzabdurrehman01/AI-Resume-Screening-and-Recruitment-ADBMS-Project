/**
 * Starts embedded PostgreSQL and initializes the recruitment_db schema.
 * Run: node scripts/setupEmbedded.mjs
 */
import EmbeddedPostgres from 'embedded-postgres';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(__dirname, '../..');
const databaseDir = path.join(projectRoot, 'data', 'pg');

const pg = new EmbeddedPostgres({
  databaseDir,
  user: 'postgres',
  password: 'password',
  port: 15432,
  persistent: true,
});

const dbFiles = [
  'schema.sql',
  'triggers.sql',
  'stored_procedures.sql',
  'views.sql',
  'seed.sql',
];

async function runSqlFile(client, filePath) {
  const sql = fs.readFileSync(filePath, 'utf8');
  console.log(`  Running ${path.basename(filePath)}...`);
  await client.query(sql);
}

async function main() {
  console.log('Starting embedded PostgreSQL...');
  const pgVersionFile = path.join(databaseDir, 'PG_VERSION');
  if (!fs.existsSync(pgVersionFile)) {
    await pg.initialise();
  } else {
    console.log('Using existing database cluster');
  }
  await pg.start();
  console.log('PostgreSQL running on port 15432');

  try {
    await pg.createDatabase('recruitment_db');
    console.log('Created database recruitment_db');
  } catch {
    console.log('Database recruitment_db already exists');
  }

  const client = pg.getPgClient('recruitment_db');
  await client.connect();

  try {
    for (const file of dbFiles) {
      await runSqlFile(client, path.join(projectRoot, 'database', file));
    }
    console.log('\nDatabase schema initialized successfully.');
  } catch (err) {
    console.error('Schema init failed:', err.message);
    if (err.position) console.error('At position:', err.position);
    process.exit(1);
  } finally {
    await client.end();
  }

  const envPath = path.join(__dirname, '../.env');
  const envContent = `PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://postgres:password@localhost:15432/recruitment_db
JWT_SECRET=dev-jwt-secret-change-in-production
JWT_EXPIRES_IN=7d
AI_SERVICE_URL=http://localhost:8000
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=5242880
`;
  fs.writeFileSync(envPath, envContent);
  console.log('Wrote server/.env with DATABASE_URL');

  console.log('\nKeep this terminal open OR run setup again before npm run dev.');
  console.log('In another terminal: cd server && npm run dev');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
