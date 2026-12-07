// يطبّق تحديثات قاعدة البيانات تلقائياً أثناء النشر على Vercel
// كل ملف في supabase/migrations يُنفَّذ مرة وحدة فقط (بالترتيب)
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const DB_URL = process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING;
const DIR = path.join(__dirname, '..', 'supabase', 'migrations');

async function main() {
  if (!DB_URL) {
    console.log('ℹ️  لا يوجد POSTGRES_URL — تخطّي تحديثات قاعدة البيانات.');
    return;
  }

  const url = new URL(DB_URL);
  url.searchParams.delete('sslmode');
  url.searchParams.delete('supa');
  const client = new Client({ connectionString: url.toString(), ssl: { rejectUnauthorized: false } });
  await client.connect();

  try {
    await client.query(`
      create table if not exists public._migrations (
        name text primary key,
        applied_at timestamptz not null default now()
      );
      alter table public._migrations enable row level security;
    `);

    const done = new Set((await client.query('select name from public._migrations')).rows.map((r) => r.name));
    const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();

    for (const file of files) {
      if (done.has(file)) continue;
      const sql = fs.readFileSync(path.join(DIR, file), 'utf8');
      console.log(`⏳ تطبيق ${file} ...`);
      await client.query('begin');
      try {
        await client.query(sql);
        await client.query('insert into public._migrations (name) values ($1)', [file]);
        await client.query('commit');
        console.log(`✅ ${file}`);
      } catch (e) {
        await client.query('rollback');
        throw new Error(`فشل ${file}: ${e.message}`);
      }
    }

    // تهيئة لوحة المنظمين أول مرة فقط (الرابط وكلمة المرور من متغيرات Vercel)
    const { ADMIN_PATH, ADMIN_PASSWORD } = process.env;
    if (ADMIN_PATH && ADMIN_PASSWORD) {
      const r = await client.query(
        `insert into public.admin_settings (id, admin_path, password_hash)
         values (1, $1, extensions.crypt($2, extensions.gen_salt('bf')))
         on conflict (id) do nothing`,
        [ADMIN_PATH, ADMIN_PASSWORD]
      );
      if (r.rowCount) console.log('✅ تم تهيئة لوحة المنظمين');
    }

    await client.query("notify pgrst, 'reload schema'");
    console.log('✅ قاعدة البيانات محدّثة');
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error('❌', e.message);
  process.exit(1); // يوقف النشر، والموقع الحالي يبقى شغّال
});
