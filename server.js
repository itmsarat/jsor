require('dotenv').config();
const express = require('express');
const crypto = require('crypto');
const path = require('path');
const store = require('./lib/store');

const app = express();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

if (!ADMIN_PASSWORD) {
  console.warn('⚠️  ADMIN_PASSWORD غير محدد — لوحة المنظمين لن تعمل.');
}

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

  if (!name) return res.status(400).json({ error: 'الاسم الكامل مطلوب.' });
  if (!ROLES.includes(role)) return res.status(400).json({ error: 'الصفة غير صحيحة.' });
  if (!/^(05|5)[0-9]{8}$/.test(phone)) {
    return res.status(400).json({ error: 'يرجى كتابة رقم جوال سعودي يبدأ بـ 05 أو 5' });
  }

  try {
    const item = await store.add({
      name, role, organization, bio, phone,
      createdAt: new Date().toISOString().split('T')[0],
    });
    res.status(201).json({ ok: true, id: item.id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'تعذر حفظ الترشيح، حاول مرة أخرى.' });
  }
});

// ---------- لوحة المنظمين (توكن موقّع، يصلح لـ Vercel) ----------
const SESSION_MS = 2 * 60 * 60 * 1000;
const secret = () => crypto.createHash('sha256').update('jsor:' + ADMIN_PASSWORD).digest();
const sign = (data) => crypto.createHmac('sha256', secret()).update(data).digest('hex');

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

app.post('/api/admin/login', (req, res) => {
  if (!ADMIN_PASSWORD || !safeEqual(req.body.password || '', ADMIN_PASSWORD)) {
    return res.status(401).json({ error: 'رمز المرور غير صحيح.' });
  }
  const exp = String(Date.now() + SESSION_MS);
  res.json({ token: exp + '.' + sign(exp) });
});

function requireAdmin(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const [exp, sig] = token.split('.');
  if (!ADMIN_PASSWORD || !exp || !sig || !safeEqual(sig, sign(exp)) || Number(exp) < Date.now()) {
    return res.status(401).json({ error: 'غير مصرح.' });
  }
  next();
}

app.get('/api/admin/candidates', requireAdmin, async (req, res) => {
  try {
    res.json(await store.all());
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'تعذر جلب البيانات.' });
  }
});

// على Vercel يُصدَّر التطبيق، وعلى جهازك يشتغل على المنفذ
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`✅ الموقع يعمل على http://localhost:${PORT}`));
}

module.exports = app;
