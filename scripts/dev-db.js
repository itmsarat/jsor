// قاعدة بيانات Postgres محلية للتطوير (بدون تثبيت) — بيانات تجريبية فقط، لا تلمس Supabase
const path = require('path');
const fs = require('fs');
const EmbeddedPostgres = require('embedded-postgres').default;

const DIR = path.join(__dirname, '..', '.devdb');
const PORT = 54329;
const URL = `postgres://postgres:postgres@localhost:${PORT}/jsor`;

async function startDevDb() {
  const pg = new EmbeddedPostgres({
    databaseDir: DIR,
    user: 'postgres',
    password: 'postgres',
    port: PORT,
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: () => {},
  });

  const fresh = !fs.existsSync(path.join(DIR, 'PG_VERSION'));
  if (fresh) await pg.initialise();
  await pg.start();

  const client = pg.getPgClient();
  await client.connect();
  const exists = await client.query("select 1 from pg_database where datname = 'jsor'");
  if (!exists.rowCount) {
    await client.query("create database jsor encoding 'UTF8' lc_collate 'C' lc_ctype 'C' template template0");
  }
  await client.end();

  // محاكاة بيئة Supabase (schema extensions + الأدوار) عشان نفس الـ migrations تشتغل محلياً
  const { Client } = require('pg');
  const c = new Client({ connectionString: URL });
  await c.connect();
  await c.query(`
    create schema if not exists extensions;
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
    end $$;
  `);
  await c.end();

  process.env.DATABASE_URL = URL;
  return pg;
}

module.exports = { startDevDb, DEV_DB_URL: URL };

if (require.main === module) {
  startDevDb()
    .then(() => console.log(`✅ قاعدة البيانات المحلية شغّالة: ${URL}`))
    .catch((e) => { console.error('❌', e); process.exit(1); });
}
