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
app.set('trust proxy', true); // Vercel أمام الخادم: نعرف https والدومين الصحيح

// ---------- واجهة لوحة المنظمين ----------
app.use('/api/admin', express.json({ limit: '6mb' }), require('./routes/admin'));

app.use(express.json({ limit: '200kb' }));

// ---------- الاستبيانات العامة ----------
const publicForms = require('./routes/public');
app.use('/api', publicForms.router);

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

// صفحة الاستبيان العام: نفس تطبيق الواجهة، مع عنوان الاستبيان وشعار برنامجه
// في وسوم المشاركة (عشان يظهر بشكل مرتب لما يُرسل الرابط في واتساب وغيره)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

app.get('/f/:slug', async (req, res) => {
  const file = path.join(PUBLIC_DIR, 'index.html');
  if (!fs.existsSync(file)) return res.status(503).type('text').send('الواجهة غير مبنية بعد. شغّل: npm run build');
  let html = fs.readFileSync(file, 'utf8').replace('<meta name="robots" content="noindex, nofollow">', '');
  try {
    const s = await publicForms.loadPublished(req.params.slug);
    if (s) {
      const origin = `${req.protocol}://${req.get('host')}`;
      const img = s.logo_url ? (s.logo_url.startsWith('/') ? origin + s.logo_url : s.logo_url) : `${origin}/masarat-logo.png`;
      const title = `${s.title} • ${s.program_name}`;
      html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>
  <meta property="og:title" content="${esc(s.title)}">
  <meta property="og:site_name" content="${esc(s.program_name)}">
  <meta property="og:image" content="${esc(img)}">
  <meta property="og:type" content="website">
  <meta name="twitter:card" content="summary">`);
    }
  } catch (e) {
    console.error(e);
  }
  res.set('Cache-Control', 'no-cache');
  res.type('html').send(html);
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
