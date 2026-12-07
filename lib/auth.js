// دخول المنظمين: كلمة مرور مشتركة مشفّرة (bcrypt) في جدول admin_settings + توكن موقّع
const crypto = require('crypto');
const db = require('./db');

const SESSION_MS = 12 * 60 * 60 * 1000; // 12 ساعة
const SECRET = crypto
  .createHash('sha256')
  .update('jsor-session:' + (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.ADMIN_PASSWORD || 'dev'))
  .digest();

const sign = (data) => crypto.createHmac('sha256', SECRET).update(data).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

async function verifyPassword(password) {
  if (!password) return false;
  const { rows } = await db.query(
    `select password_hash = extensions.crypt($1, password_hash) as ok
       from public.admin_settings where id = 1`,
    [String(password)]
  );
  return rows[0]?.ok === true;
}

async function setPassword(password) {
  await db.query(
    `update public.admin_settings
        set password_hash = extensions.crypt($1, extensions.gen_salt('bf'))
      where id = 1`,
    [String(password)]
  );
}

function issueToken() {
  const exp = String(Date.now() + SESSION_MS);
  return exp + '.' + sign(exp);
}

function requireAdmin(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const [exp, sig] = token.split('.');
  if (!exp || !sig || !safeEqual(sig, sign(exp)) || Number(exp) < Date.now()) {
    return res.status(401).json({ error: 'انتهت الجلسة، سجّل الدخول من جديد.' });
  }
  next();
}

module.exports = { verifyPassword, setPassword, issueToken, requireAdmin, safeEqual, sleep };
