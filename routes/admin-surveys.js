// إدارة الاستبيانات (محمية: تُركَّب بعد التحقق من دخول المنظم)
const express = require('express');
const crypto = require('crypto');
const db = require('../lib/db');
const { clean, h, httpError, uuidParam, cleanTheme } = require('../lib/http');
const S = require('../shared/survey.cjs');
const surveyMail = require('../lib/survey-mail');

const router = express.Router();
router.param('id', uuidParam);
router.param('pid', uuidParam);

// ---------- الرابط التلقائي ----------
const SLUG_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
const RESERVED = ['jsoor', 'new', 'admin', 'api'];
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])?$/;

function randomSlug() {
  const bytes = crypto.randomBytes(6);
  return Array.from(bytes, (b) => SLUG_CHARS[b % SLUG_CHARS.length]).join('');
}

async function uniqueSlug(client = db) {
  for (let i = 0; i < 10; i++) {
    const s = randomSlug();
    const { rowCount } = await client.query('select 1 from public.surveys where slug = $1', [s]);
    if (!rowCount && !RESERVED.includes(s)) return s;
  }
  throw new Error('تعذر توليد رابط فريد');
}

// ---------- تنظيف المدخلات ----------
const MAX_SCHEMA_BYTES = 800 * 1024;

function cleanSchema(schema) {
  if (!schema || typeof schema !== 'object' || !Array.isArray(schema.sections)) throw httpError(400, 'شكل الاستبيان غير صالح.');
  if (JSON.stringify(schema).length > MAX_SCHEMA_BYTES) throw httpError(413, 'الاستبيان كبير جداً.');
  if (schema.sections.length > 60) throw httpError(400, 'عدد الأقسام كبير جداً.');
  const ids = new Set();
  const uid = (v) => {
    let id = clean(v, 40) || S.newId();
    while (ids.has(id)) id = S.newId();
    ids.add(id);
    return id;
  };
  return {
    description: clean(schema.description, 20000),
    sections: schema.sections.map((sec) => {
      if (!sec || !Array.isArray(sec.items)) throw httpError(400, 'شكل القسم غير صالح.');
      if (sec.items.length > 300) throw httpError(400, 'عدد الأسئلة في القسم كبير جداً.');
      return {
        ...sec,
        id: uid(sec.id),
        title: clean(sec.title, 300),
        description: clean(sec.description, 20000),
        next: clean(sec.next, 40) || 'auto',
        items: sec.items.map((item) => {
          if (!item || !S.ALL_TYPES.includes(item.type)) throw httpError(400, 'نوع سؤال غير معروف.');
          return { ...item, id: uid(item.id), title: clean(item.title, 1000), description: clean(item.description, 20000) };
        }),
      };
    }),
  };
}

function isoOrNull(v) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function cleanSettings(s) {
  s = s && typeof s === 'object' ? s : {};
  const max = Number.parseInt(s.maxResponses, 10);
  const redirect = clean(s.redirectUrl, 1000);
  return {
    accepting: s.accepting !== false,
    openAt: isoOrNull(s.openAt),
    closeAt: isoOrNull(s.closeAt),
    maxResponses: Number.isFinite(max) && max > 0 ? max : null,
    onePerEmail: Boolean(s.onePerEmail),
    emailItem: clean(s.emailItem, 40) || null,
    showProgress: s.showProgress !== false,
    showNumber: s.showNumber !== false,
    submitLabel: clean(s.submitLabel, 40),
    confirmMessage: clean(s.confirmMessage, 20000),
    closedMessage: clean(s.closedMessage, 2000),
    redirectUrl: /^https:\/\//.test(redirect) ? redirect : '',
  };
}

// ---------- الاستعلامات ----------
const SURVEY_FIELDS = `
  s.id, s.program_id, s.title, s.slug, s.status, s.published_version, s.created_at, s.updated_at,
  (select count(*) from public.responses r where r.survey_id = s.id)::int as response_count,
  (select max(r.created_at) from public.responses r where r.survey_id = s.id) as last_response_at`;

async function getSurvey(id) {
  const { rows } = await db.query(
    `select s.*, ${SURVEY_FIELDS},
            (s.published_version > 0 and s.schema is distinct from
              (select v.schema from public.survey_versions v where v.survey_id = s.id and v.version = s.published_version)
            ) as has_unpublished,
            json_build_object('id', p.id, 'name', p.name, 'logo_url', p.logo_url, 'cover_url', p.cover_url, 'theme', p.theme) as program
       from public.surveys s join public.programs p on p.id = s.program_id
      where s.id = $1`,
    [id]
  );
  if (!rows[0]) throw httpError(404, 'الاستبيان غير موجود.');
  rows[0].email = surveyMail.emailConfig(rows[0].email);
  return rows[0];
}

function starterSchema() {
  return {
    description: '',
    sections: [{
      id: S.newId(), title: '', description: '', next: 'auto',
      items: [{ id: S.newId(), type: 'radio', title: '', required: false,
        options: [{ id: S.newId(), label: 'الخيار 1' }] }],
    }],
  };
}

// ---------- المسارات ----------
router.get('/programs/:pid/surveys', h(async (req, res) => {
  const { rows } = await db.query(
    `select ${SURVEY_FIELDS} from public.surveys s where s.program_id = $1 order by s.created_at desc`,
    [req.params.pid]
  );
  res.json(rows);
}));

router.post('/programs/:pid/surveys', h(async (req, res) => {
  const title = clean(req.body.title, 200) || 'استبيان بدون عنوان';
  const { rowCount } = await db.query('select 1 from public.programs where id = $1', [req.params.pid]);
  if (!rowCount) throw httpError(404, 'البرنامج غير موجود.');
  const { rows } = await db.query(
    `insert into public.surveys (program_id, title, slug, schema, settings)
     values ($1, $2, $3, $4, $5) returning id`,
    [req.params.pid, title, await uniqueSlug(), starterSchema(), cleanSettings({})]
  );
  res.status(201).json(await getSurvey(rows[0].id));
}));

router.get('/surveys/:id', h(async (req, res) => {
  res.json(await getSurvey(req.params.id));
}));

// حفظ المسودة (الحفظ التلقائي)
router.put('/surveys/:id', h(async (req, res) => {
  const title = clean(req.body.title, 200);
  if (!title) throw httpError(400, 'عنوان الاستبيان مطلوب.');
  const { rowCount } = await db.query(
    `update public.surveys set title = $2, schema = $3, theme = $4, settings = $5,
            email = coalesce($6, email), updated_at = now() where id = $1`,
    [req.params.id, title, cleanSchema(req.body.schema), cleanTheme(req.body.theme), cleanSettings(req.body.settings),
     req.body.email === undefined ? null : cleanEmail(req.body.email)]
  );
  if (!rowCount) throw httpError(404, 'الاستبيان غير موجود.');
  res.json(await getSurvey(req.params.id));
}));

router.put('/surveys/:id/slug', h(async (req, res) => {
  const slug = clean(req.body.slug, 40).toLowerCase();
  if (!SLUG_RE.test(slug)) throw httpError(400, 'الرابط لازم يكون 3 إلى 40 حرف إنجليزي صغير أو رقم أو شرطة (-).');
  if (RESERVED.includes(slug)) throw httpError(409, 'هذا الرابط محجوز، اختر غيره.');
  // الرابط يتجمّد بعد أول نشر: الناس عندهم الرابط، فتغييره يكسره عليهم
  const { rows: cur } = await db.query('select published_version from public.surveys where id = $1', [req.params.id]);
  if (cur[0]?.published_version > 0) throw httpError(409, 'رابط الاستبيان المنشور ثابت ولا يمكن تغييره.');
  const { rowCount: taken } = await db.query('select 1 from public.surveys where slug = $1 and id <> $2', [slug, req.params.id]);
  if (taken) throw httpError(409, 'هذا الرابط مستخدم لاستبيان ثاني.');
  const { rowCount } = await db.query('update public.surveys set slug = $2, updated_at = now() where id = $1', [req.params.id, slug]);
  if (!rowCount) throw httpError(404, 'الاستبيان غير موجود.');
  res.json(await getSurvey(req.params.id));
}));

// النشر: نسخة ثابتة من الأسئلة تُعرض للناس وترتبط بها الإجابات
router.post('/surveys/:id/publish', h(async (req, res) => {
  await db.tx(async (c) => {
    const { rows } = await c.query('select schema, published_version from public.surveys where id = $1 for update', [req.params.id]);
    if (!rows[0]) throw httpError(404, 'الاستبيان غير موجود.');
    const problems = S.publishProblems(rows[0].schema);
    if (problems.length) throw Object.assign(httpError(400, problems[0]), { details: { problems } });
    const version = rows[0].published_version + 1;
    await c.query('insert into public.survey_versions (survey_id, version, schema) values ($1, $2, $3)',
      [req.params.id, version, rows[0].schema]);
    await c.query(`update public.surveys set published_version = $2, status = 'published', updated_at = now() where id = $1`,
      [req.params.id, version]);
  });
  res.json(await getSurvey(req.params.id));
}));

// إيقاف/استئناف استقبال الإجابات
router.post('/surveys/:id/status', h(async (req, res) => {
  const status = req.body.status === 'closed' ? 'closed' : 'published';
  const { rowCount } = await db.query(
    `update public.surveys set status = $2, updated_at = now() where id = $1 and published_version > 0`,
    [req.params.id, status]
  );
  if (!rowCount) throw httpError(400, 'انشر الاستبيان أول.');
  res.json(await getSurvey(req.params.id));
}));

router.post('/surveys/:id/duplicate', h(async (req, res) => {
  const { rows } = await db.query(
    `insert into public.surveys (program_id, title, slug, schema, theme, settings, email)
     select program_id, title || ' (نسخة)', $2, schema, theme, settings, email from public.surveys where id = $1
     returning id`,
    [req.params.id, await uniqueSlug()]
  );
  if (!rows[0]) throw httpError(404, 'الاستبيان غير موجود.');
  res.status(201).json(await getSurvey(rows[0].id));
}));

router.delete('/surveys/:id', h(async (req, res) => {
  const { rowCount } = await db.query('delete from public.surveys where id = $1', [req.params.id]);
  if (!rowCount) throw httpError(404, 'الاستبيان غير موجود.');
  res.json({ ok: true });
}));

// ---------- رسالة التأكيد على البريد ----------
function cleanEmail(e) {
  e = e && typeof e === 'object' ? e : {};
  return {
    enabled: e.enabled === true, // ما يتفعل إلا بقرار صريح
    subject: clean(e.subject, 200),
    body: surveyMail.sanitize(clean(e.body, 50000)),
    fromName: clean(e.fromName, 80),
    emailItem: clean(e.emailItem, 40) || null,
  };
}

const originOf = (req) => `${req.protocol}://${req.get('host')}`;

// تجهيز رسالة بإجابات وهمية (للمعاينة والتجربة) حسب إعدادات المسودة الحالية
// realAnswers: إجابات حقيقية (لو المعاينة لبريد سبق وعبّى الاستبيان)، وإلا إجابات وهمية
async function sampleMessage(req, realAnswers) {
  const s = await surveyMail.loadContext(req.params.id);
  if (!s) throw httpError(404, 'الاستبيان غير موجود.');
  const schema = req.body.schema && Array.isArray(req.body.schema.sections) ? req.body.schema
    : (await db.query('select schema from public.surveys where id = $1', [req.params.id])).rows[0].schema;
  const cfg = surveyMail.emailConfig(req.body.email ? cleanEmail(req.body.email) : s.email);
  const answers = realAnswers ? { ...realAnswers } : {};
  if (!realAnswers) (schema.sections || []).flatMap((x) => x.items || []).forEach((i) => { if (S.isInput(i.type)) answers[i.id] = `(${String(i.title || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim() || 'إجابة'})`; });
  const msg = surveyMail.render({
    title: clean(req.body.title, 200) || s.title, programName: s.program_name, logoUrl: s.logo_url,
    theme: { ...(s.program_theme || {}), ...(req.body.theme || s.theme || {}) }, schema, answers, origin: originOf(req),
  }, cfg);
  return { ...msg, fromName: cfg.fromName || s.program_name };
}

router.post('/surveys/:id/email/preview', h(async (req, res) => {
  res.json(await sampleMessage(req));
}));

// إرسال معاينة لإيميلات يحددها المنظم فقط — ما تروح لأي مشارك.
// لو الإيميل سبق وعبّى الاستبيان، تطلع المعاينة بإجاباته الحقيقية (آخر إجابة له) عشان يتأكد من المنشن.
router.post('/surveys/:id/email/test', h(async (req, res) => {
  const list = [...new Set((Array.isArray(req.body.to) ? req.body.to : String(req.body.to || '').split(/[\s,;،]+/))
    .map((x) => clean(x, 200).toLowerCase()).filter(Boolean))];
  if (!list.length) throw httpError(400, 'اكتب إيميل واحد على الأقل للمعاينة.');
  if (list.length > 5) throw httpError(400, 'الحد ٥ إيميلات في المرة.');
  const bad = list.filter((x) => !surveyMail.EMAIL_RE.test(x));
  if (bad.length) throw httpError(400, 'إيميل غير صحيح: ' + bad.join('، '));
  const { sendMail, mailEnabled } = require('../lib/mailer');
  if (!mailEnabled) throw httpError(503, 'إعدادات البريد غير مكتملة على الخادم.');
  const s = await surveyMail.loadContext(req.params.id);
  if (!s) throw httpError(404, 'الاستبيان غير موجود.');
  const cfg = surveyMail.emailConfig(req.body.email ? cleanEmail(req.body.email) : s.email);
  const { rows } = await db.query(
    `select r.answers, v.schema from public.responses r
       join public.survey_versions v on v.survey_id = r.survey_id and v.version = r.version
      where r.survey_id = $1 order by r.number desc`, [req.params.id]);
  const found = new Map();
  for (const r of rows) {
    // نلقى الشخص بإيميله في سؤال البريد، أو في أي سؤال ثاني كتب فيه إيميله
    const mine = new Set([surveyMail.recipientFor(r.schema, cfg, r.answers), ...surveyMail.emailsIn(r.answers)]);
    for (const to of mine) if (to && list.includes(to) && !found.has(to)) found.set(to, r.answers);
  }
  const sent = [], failed = [];
  for (const to of list) {
    const { subject, html, fromName } = await sampleMessage(req, found.get(to));
    try { await sendMail({ to, subject: '[معاينة] ' + subject, html, fromName }); sent.push({ to, real: found.has(to) }); }
    catch (e) { failed.push({ to, error: e.message }); }
  }
  if (!sent.length) throw httpError(502, 'تعذر الإرسال: ' + failed[0].error);
  res.json({ sent, failed });
}));

// ---------- إرسال الرسالة لجميع المسجلين (بزر وتأكيد من المنظم) ----------
// كل إيميل ياخذ الرسالة مرة وحدة حتى لو سجّل أكثر من مرة. نفس الرسالة بالضبط، بإجابات الشخص.
// كل عملية إرسال لها معرّف (runId)، فلو انقطعت تكمل من حيث وقفت بدون تكرار.
const PENDING = `r.survey_id = $1 and (r.meta->>'bulk_run' is distinct from $2 or r.meta->>'bulk' = 'failed')`;

router.get('/surveys/:id/email/audience', h(async (req, res) => {
  const s = await surveyMail.loadContext(req.params.id);
  if (!s) throw httpError(404, 'الاستبيان غير موجود.');
  const cfg = surveyMail.emailConfig(s.email);
  const { rows } = await db.query(
    `select r.answers, v.schema from public.responses r
       join public.survey_versions v on v.survey_id = r.survey_id and v.version = r.version where r.survey_id = $1`,
    [req.params.id]);
  const emails = new Set(rows.map((r) => surveyMail.recipientFor(r.schema, cfg, r.answers)).filter(Boolean));
  res.set('Cache-Control', 'no-store');
  res.json({ responses: rows.length, recipients: emails.size, mailConfigured: require('../lib/mailer').mailEnabled });
}));

router.post('/surveys/:id/email/send-all', h(async (req, res) => {
  const run = clean(req.body.runId, 40);
  if (!/^[a-z0-9-]{8,40}$/.test(run)) throw httpError(400, 'معرّف الإرسال غير صحيح.');
  if (!require('../lib/mailer').mailEnabled) throw httpError(503, 'إعدادات البريد غير مكتملة على الخادم.');
  const s = await surveyMail.loadContext(req.params.id);
  if (!s) throw httpError(404, 'الاستبيان غير موجود.');
  const cfg = surveyMail.emailConfig(s.email);
  const { rows: batch } = await db.query(
    `select r.id, r.answers, v.schema from public.responses r
       join public.survey_versions v on v.survey_id = r.survey_id and v.version = r.version
      where ${PENDING} order by r.number limit 3`,
    [req.params.id, run]);
  const mark = (id, status, to, error) => db.query(
    `update public.responses set meta = meta || jsonb_build_object('bulk_run', $2::text, 'bulk', $3::text,
       'bulk_to', $4::text, 'bulk_error', $5::text, 'bulk_at', now()) where id = $1`,
    [id, run, status, to, error ? String(error).slice(0, 300) : null]);
  const result = { sent: 0, no_email: 0, duplicate: 0, failed: 0 };
  let error = null;
  for (const r of batch) {
    const to = surveyMail.recipientFor(r.schema, cfg, r.answers);
    if (!to) { await mark(r.id, 'no_email', null); result.no_email++; continue; }
    const { rowCount: dup } = await db.query(
      `select 1 from public.responses where survey_id = $1 and meta->>'bulk_run' = $2 and meta->>'bulk' = 'sent' and meta->>'bulk_to' = $3 limit 1`,
      [req.params.id, run, to]);
    if (dup) { await mark(r.id, 'duplicate', to); result.duplicate++; continue; }
    const d = await surveyMail.deliver({ survey: s, schema: r.schema, answers: r.answers, origin: originOf(req), to });
    await mark(r.id, d.status, to, d.error);
    result[d.status]++;
    if (d.status === 'failed') { error = d.error; break; } // نوقف ونخلي المنظم يقرر (مثلاً حد Gmail اليومي)
  }
  // الباقي (بدون اللي فشلت في هذي الدفعة، عشان ما ندخل في تكرار لا نهائي)
  const { rows: left } = await db.query(
    `select count(*)::int n from public.responses r where ${PENDING} and not coalesce(r.meta->>'bulk_run' = $2 and r.meta->>'bulk' = 'failed', false)`,
    [req.params.id, run]);
  res.json({ ...result, remaining: left[0].n, error });
}));

// ---------- الإجابات ----------
// كل الإجابات مع نسخ الأسئلة اللي أُجيب عليها (عشان الأعمدة تكون صحيحة حتى لو تعدّلت الأسئلة)
router.get('/surveys/:id/responses', h(async (req, res) => {
  const [{ rows: responses }, { rows: versions }] = await Promise.all([
    db.query(
      `select id, number, version, answers, respondent_email, meta, created_at
         from public.responses where survey_id = $1 order by number desc limit 20000`,
      [req.params.id]
    ),
    db.query('select version, schema from public.survey_versions where survey_id = $1 order by version', [req.params.id]),
  ]);
  res.set('Cache-Control', 'no-store');
  res.json({ responses, versions });
}));

// حذف إجابات (وحدة أو أكثر)
router.post('/surveys/:id/responses/delete', h(async (req, res) => {
  const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).map(Number).filter(Number.isInteger).slice(0, 20000);
  if (!ids.length) throw httpError(400, 'ما فيه إجابات محددة.');
  const { rowCount } = await db.query('delete from public.responses where survey_id = $1 and id = any($2::bigint[])', [req.params.id, ids]);
  res.json({ deleted: rowCount });
}));

module.exports = router;
