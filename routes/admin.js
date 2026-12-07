// واجهة برمجة لوحة المنظمين (كل المسارات محمية ما عدا تسجيل الدخول)
const express = require('express');
const db = require('../lib/db');
const auth = require('../lib/auth');
const { uploadImage } = require('../lib/storage');

const router = express.Router();
const clean = (v, max) => String(v ?? '').trim().slice(0, max);

// يلتقط أخطاء الدوال async ويرجع رسالة واضحة
const h = (fn) => (req, res) =>
  fn(req, res).catch((e) => {
    console.error(e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'حدث خطأ في الخادم، حاول مرة أخرى.' });
  });

// ---------- الدخول ----------
router.post('/login', h(async (req, res) => {
  const ok = await auth.verifyPassword(clean(req.body.password, 200));
  if (!ok) {
    await auth.sleep(1000); // يبطّئ محاولات التخمين
    return res.status(401).json({ error: 'كلمة المرور غير صحيحة.' });
  }
  res.json({ token: auth.issueToken() });
}));

router.use(auth.requireAdmin);

// أي معرّف غير صالح = غير موجود (بدل خطأ من قاعدة البيانات)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
router.param('id', (req, res, next, id) =>
  UUID.test(id) ? next() : res.status(404).json({ error: 'غير موجود.' }));

router.post('/password', h(async (req, res) => {
  const current = clean(req.body.current, 200);
  const next = clean(req.body.next, 200);
  if (next.length < 8) return res.status(400).json({ error: 'كلمة المرور الجديدة لازم تكون 8 أحرف على الأقل.' });
  if (!(await auth.verifyPassword(current))) {
    await auth.sleep(1000);
    return res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة.' });
  }
  await auth.setPassword(next);
  res.json({ ok: true });
}));

// ---------- رفع الصور ----------
router.post('/uploads', express.json({ limit: '5mb' }), h(async (req, res) => {
  const url = await uploadImage(req.body.dataUrl, clean(req.body.folder, 40));
  res.json({ url });
}));

// ---------- البرامج ----------
const THEME_KEYS = ['primary', 'secondary', 'background', 'text', 'font', 'header'];
const COLOR = /^#[0-9a-f]{6}$/i;
const FONTS = ['Cairo', 'Tajawal', 'IBM Plex Sans Arabic', 'Almarai', 'Noto Kufi Arabic'];
const HEADERS = ['pattern', 'solid', 'gradient', 'cover'];

function cleanTheme(t = {}) {
  const out = {};
  for (const k of THEME_KEYS) {
    const v = t[k];
    if (v == null || v === '') continue;
    if (['primary', 'secondary', 'background', 'text'].includes(k) && COLOR.test(v)) out[k] = v;
    if (k === 'font' && FONTS.includes(v)) out[k] = v;
    if (k === 'header' && HEADERS.includes(v)) out[k] = v;
  }
  return out;
}

const cleanUrl = (v) => {
  const s = clean(v, 1000);
  return /^(https:\/\/|\/uploads\/)/.test(s) ? s : null;
};

function programInput(body) {
  const name = clean(body.name, 120);
  if (!name) throw Object.assign(new Error('اسم البرنامج مطلوب.'), { status: 400 });
  return {
    name,
    description: clean(body.description, 2000),
    logo_url: cleanUrl(body.logo_url),
    cover_url: cleanUrl(body.cover_url),
    theme: cleanTheme(body.theme),
  };
}

const PROGRAM_STATS = `
  select p.*,
         (select count(*) from public.surveys s where s.program_id = p.id)::int as survey_count,
         (select count(*) from public.responses r join public.surveys s on s.id = r.survey_id
           where s.program_id = p.id)::int as response_count
    from public.programs p`;

router.get('/programs', h(async (req, res) => {
  const archived = req.query.archived === '1';
  const { rows } = await db.query(`${PROGRAM_STATS} where p.archived = $1 order by p.created_at desc`, [archived]);
  res.json(rows);
}));

router.get('/programs/:id', h(async (req, res) => {
  const { rows } = await db.query(`${PROGRAM_STATS} where p.id = $1`, [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'البرنامج غير موجود.' });
  res.json(rows[0]);
}));

router.post('/programs', h(async (req, res) => {
  const p = programInput(req.body);
  const { rows } = await db.query(
    `insert into public.programs (name, description, logo_url, cover_url, theme)
     values ($1, $2, $3, $4, $5) returning *`,
    [p.name, p.description, p.logo_url, p.cover_url, p.theme]
  );
  res.status(201).json(rows[0]);
}));

router.put('/programs/:id', h(async (req, res) => {
  const p = programInput(req.body);
  const { rows } = await db.query(
    `update public.programs
        set name = $2, description = $3, logo_url = $4, cover_url = $5, theme = $6, updated_at = now()
      where id = $1 returning *`,
    [req.params.id, p.name, p.description, p.logo_url, p.cover_url, p.theme]
  );
  if (!rows[0]) return res.status(404).json({ error: 'البرنامج غير موجود.' });
  res.json(rows[0]);
}));

router.post('/programs/:id/archive', h(async (req, res) => {
  const archived = req.body.archived !== false;
  const { rowCount } = await db.query(
    'update public.programs set archived = $2, updated_at = now() where id = $1',
    [req.params.id, archived]
  );
  if (!rowCount) return res.status(404).json({ error: 'البرنامج غير موجود.' });
  res.json({ ok: true });
}));

// ---------- نظرة عامة ----------
router.get('/overview', h(async (req, res) => {
  const { rows } = await db.query(`
    select (select count(*) from public.programs where not archived)::int as programs,
           (select count(*) from public.surveys)::int as surveys,
           (select count(*) from public.surveys where status = 'published')::int as published,
           (select count(*) from public.responses)::int as responses,
           (select count(*) from public.responses where created_at > now() - interval '7 days')::int as responses_week
  `);
  res.json(rows[0]);
}));

module.exports = router;
