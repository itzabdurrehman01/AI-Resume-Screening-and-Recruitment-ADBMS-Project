import EmbeddedPostgres from 'embedded-postgres';
import path from 'path';
import fs from 'fs';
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

const pgVersionFile = path.join(databaseDir, 'PG_VERSION');

async function main() {
  if (!fs.existsSync(pgVersionFile)) {
    console.error('Database not initialized. Run: npm run db:setup');
    process.exit(1);
  }
  try {
    await pg.start();
  } catch (err) {
    if (String(err).includes('postmaster.pid') || String(err).includes('already exists')) {
      console.log('PostgreSQL already running on localhost:15432');
    } else {
      throw err;
    }
  }
  console.log('PostgreSQL on localhost:15432 (Ctrl+C to stop if started by this script)');

  const shutdown = async () => {
    console.log('\nStopping PostgreSQL...');
    await pg.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await new Promise(() => {});
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
