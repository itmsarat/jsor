// يطبّق تحديثات قاعدة البيانات تلقائياً (عند النشر على Vercel، ومحلياً عبر npm run dev)
// كل ملف في supabase/migrations يُنفَّذ مرة وحدة فقط (بالترتيب)
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const { connectionConfig } = require('../lib/db');

const DIR = path.join(__dirname, '..', 'supabase', 'migrations');

async function migrate({ quiet = false } = {}) {
  const log = quiet ? () => {} : console.log;
  const cfg = connectionConfig();
  if (!cfg) {
    log('ℹ️  لا يوجد رابط قاعدة بيانات — تخطّي التحديثات.');
    return;
  }

  const client = new Client(cfg);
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
      log(`⏳ تطبيق ${file} ...`);
      await client.query('begin');
      try {
        await client.query(sql);
        await client.query('insert into public._migrations (name) values ($1)', [file]);
        await client.query('commit');
        log(`✅ ${file}`);
      } catch (e) {
        await client.query('rollback');
        throw new Error(`فشل ${file}: ${e.message}`);
      }
    }

    // تهيئة كلمة مرور المنظمين أول مرة فقط (لو موجودة في المتغيرات)
    const { ADMIN_PATH, ADMIN_PASSWORD } = process.env;
    if (ADMIN_PASSWORD) {
      const r = await client.query(
        `insert into public.admin_settings (id, admin_path, password_hash)
         values (1, $1, extensions.crypt($2, extensions.gen_salt('bf')))
         on conflict (id) do nothing`,
        [ADMIN_PATH || 'unused', ADMIN_PASSWORD]
      );
      if (r.rowCount) log('✅ تم تهيئة كلمة مرور المنظمين');
    }

    await client.query("notify pgrst, 'reload schema'");
    log('✅ قاعدة البيانات محدّثة');
  } finally {
    await client.end();
  }
}

module.exports = { migrate };

if (require.main === module) {
  migrate().catch((e) => {
    console.error('❌', e.message);
    process.exit(1); // يوقف النشر، والموقع الحالي يبقى شغّال
  });
}
