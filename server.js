require('dotenv').config();
const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const store = require('./lib/store');
const mailer = require('./lib/mailer');

const app = express();

app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- استقبال الترشيحات ----------
const ROLES = ['خبير', 'موهوب', 'ممارس'];
const clean = (v, max) => String(v ?? '').trim().slice(0, max);

app.post('/api/candidates', async (req, res) => {
  const name = clean(req.body.name, 150);
  const role = clean(req.body.role, 20);
  const organization = clean(req.body.organization, 200) || 'مستقل';
  const bio = clean(req.body.bio, 400) || 'لم يتم إضافة نبذة مسبقة.';
  const phone = clean(req.body.phone, 20).replace(/[\s\-()]/g, '');
  const email = clean(req.body.email, 200).toLowerCase();

  if (!name) return res.status(400).json({ error: 'الاسم الكامل مطلوب.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return res.status(400).json({ error: 'يرجى كتابة بريد إلكتروني صحيح.' });
  }
  if (!ROLES.includes(role)) return res.status(400).json({ error: 'الصفة غير صحيحة.' });
  if (!/^(05|5)[0-9]{8}$/.test(phone)) {
    return res.status(400).json({ error: 'يرجى كتابة رقم جوال سعودي يبدأ بـ 05 أو 5' });
  }

  try {
    const item = await store.add({
      name, role, organization, bio, phone, email,
      createdAt: new Date().toISOString().split('T')[0],
    });
    // إرسال رسالة التأكيد (لو فشل الإيميل، الترشيح يبقى محفوظ)
    await mailer.sendConfirmation({ ...item, email });
    res.status(201).json({ ok: true, id: item.id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'تعذر حفظ الترشيح، حاول مرة أخرى.' });
  }
});

// ---------- لوحة المنظمين (رابط سري + كلمة مرور من قاعدة البيانات) ----------
const SESSION_MS = 2 * 60 * 60 * 1000;
const SECRET = crypto
  .createHash('sha256')
  .update('jsor-session:' + (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.ADMIN_PASSWORD || ''))
  .digest();
const sign = (data) => crypto.createHmac('sha256', SECRET).update(data).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// الدخول يحتاج الرابط السري + كلمة المرور معاً
app.post('/api/admin/login', async (req, res) => {
  try {
    const adminPath = await store.getAdminPath();
    const okPath = adminPath && safeEqual(clean(req.body.path, 200), adminPath);
    const okPass = okPath && (await store.verifyAdminPassword(clean(req.body.password, 200)));
    if (!okPass) {
      await sleep(1000); // يبطّئ محاولات التخمين
      return res.status(401).json({ error: 'رمز المرور غير صحيح.' });
    }
    const exp = String(Date.now() + SESSION_MS);
    res.json({ token: exp + '.' + sign(exp) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'تعذر التحقق، حاول مرة أخرى.' });
  }
});

function requireAdmin(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const [exp, sig] = token.split('.');
  if (!exp || !sig || !safeEqual(sig, sign(exp)) || Number(exp) < Date.now()) {
    return res.status(401).json({ error: 'غير مصرح.' });
  }
  next();
}

app.get('/api/admin/candidates', requireAdmin, async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    res.json(await store.all());
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'تعذر جلب البيانات.' });
  }
});

// تغيير كلمة المرور من داخل اللوحة (تُحفظ مشفّرة في قاعدة البيانات)
app.post('/api/admin/password', requireAdmin, async (req, res) => {
  const current = clean(req.body.current, 200);
  const next = clean(req.body.next, 200);
  if (next.length < 8) return res.status(400).json({ error: 'كلمة المرور الجديدة لازم تكون 8 أحرف على الأقل.' });
  try {
    if (!(await store.verifyAdminPassword(current))) {
      await sleep(1000);
      return res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة.' });
    }
    await store.setAdminPassword(next);
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'تعذر تغيير كلمة المرور.' });
  }
});

// صفحة المنظمين: تظهر فقط على الرابط السري، وغيره يعطي 404
app.get('/:slug', async (req, res, next) => {
  try {
    const adminPath = await store.getAdminPath();
    if (!adminPath || !safeEqual(req.params.slug, adminPath)) return next();
    res.set({
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'no-referrer',
    });
    res.type('html').send(fs.readFileSync(path.join(__dirname, 'views', 'admin.html'), 'utf8'));
  } catch (e) {
    console.error(e);
    next();
  }
});

app.use((req, res) => {
  res.status(404).type('html').send(
    '<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="UTF-8"><title>غير موجود</title>' +
    '<body style="font-family:sans-serif;text-align:center;padding:4rem;color:#0F3A25">' +
    '<h1>404</h1><p>الصفحة غير موجودة.</p><a href="/">الرجوع للرئيسية</a></body></html>'
  );
});

// على Vercel يُصدَّر التطبيق، وعلى جهازك يشتغل على المنفذ
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`✅ الموقع يعمل على http://localhost:${PORT}`));
}

module.exports = app;
