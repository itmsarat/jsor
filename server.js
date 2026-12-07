require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const store = require('./lib/store');
const mailer = require('./lib/mailer');
const { LOCAL_DIR } = require('./lib/storage');

const app = express();
const PUBLIC_DIR = path.join(__dirname, 'public'); // مخرجات بناء الواجهة (Vite)

app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

// ---------- واجهة لوحة المنظمين ----------
app.use('/api/admin', require('./routes/admin'));

// ---------- نموذج جسور القديم (مؤقتاً لين ينتقل للنظام الجديد) ----------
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
    await mailer.sendConfirmation({ ...item, email });
    res.status(201).json({ ok: true, id: item.id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'تعذر حفظ الترشيح، حاول مرة أخرى.' });
  }
});

app.get('/f/jsoor', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'jsoor-legacy.html'));
});

// الرابط السري القديم للوحة المنظمين → الصفحة الرئيسية
app.get(/^\/org-[0-9a-f]+\/?$/, (req, res) => res.redirect(301, '/'));

// ---------- الملفات الثابتة ----------
app.use(express.static(PUBLIC_DIR, { index: false }));
app.use('/uploads', express.static(LOCAL_DIR)); // الصور المرفوعة أثناء التطوير المحلي

app.use('/api', (req, res) => res.status(404).json({ error: 'غير موجود.' }));

// ---------- تطبيق الواجهة (React): أي صفحة ثانية ترجع index.html ----------
app.get(/.*/, (req, res) => {
  const file = path.join(PUBLIC_DIR, 'index.html');
  if (!fs.existsSync(file)) {
    return res.status(503).type('text').send('الواجهة غير مبنية بعد. شغّل: npm run build');
  }
  res.set('Cache-Control', 'no-cache');
  res.type('html').send(fs.readFileSync(file, 'utf8'));
});

// على Vercel يُصدَّر التطبيق، وعلى جهازك يشتغل على المنفذ
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`✅ الخادم يعمل على http://localhost:${PORT}`));
}

module.exports = app;
