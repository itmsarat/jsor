// اتصال قاعدة البيانات (Postgres) — Supabase على Vercel، وPostgres محلي للتطوير
const { Pool } = require('pg');

function connectionConfig() {
  const raw = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING;
  if (!raw) return null;
  const url = new URL(raw);
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  url.searchParams.delete('sslmode');
  url.searchParams.delete('supa');
  return {
    connectionString: url.toString(),
    ssl: local ? false : { rejectUnauthorized: false },
  };
}

let pool = null;
function getPool() {
  if (!pool) {
    const cfg = connectionConfig();
    if (!cfg) throw new Error('لا يوجد رابط قاعدة بيانات (DATABASE_URL أو POSTGRES_URL).');
    // على Vercel كل نسخة من الخادم تفتح اتصال واحد فقط عبر الـ pooler
    pool = new Pool({ ...cfg, max: process.env.VERCEL ? 1 : 5, idleTimeoutMillis: 10000 });
    // انقطاع اتصال خامل ما يطيّح الخادم؛ الطلب الجاي يفتح اتصال جديد
    pool.on('error', (e) => console.error('db idle client error:', e.message));
  }
  return pool;
}

const query = (text, params) => getPool().query(text, params);

// تنفيذ عدة أوامر في معاملة وحدة
async function tx(fn) {
  const client = await getPool().connect();
  try {
    await client.query('begin');
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}

module.exports = { query, tx, connectionConfig };
