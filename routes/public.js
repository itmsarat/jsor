// الاستبيانات العامة: عرض الاستبيان المنشور واستقبال الإجابات (بدون دخول)
const express = require('express');
const db = require('../lib/db');
const { clean, h, httpError } = require('../lib/http');
const S = require('../shared/survey.cjs');
const surveyMail = require('../lib/survey-mail');

const router = express.Router();

// يجيب الاستبيان المنشور مع نسخة أسئلته وهوية برنامجه
async function loadPublished(slug) {
  slug = clean(slug, 40).toLowerCase();
  const { rows } = await db.query(
    `select s.id, s.title, s.slug, s.status, s.theme, s.settings, s.email, s.published_version,
            v.schema,
            p.name as program_name, p.logo_url, p.cover_url, p.theme as program_theme,
            (select count(*) from public.responses r where r.survey_id = s.id)::int as response_count
       from public.surveys s
       join public.programs p on p.id = s.program_id
       join public.survey_versions v on v.survey_id = s.id and v.version = s.published_version
      where s.slug = $1 and s.status in ('published', 'closed')`,
    [slug]
  );
  return rows[0] || null;
}

// هل الاستبيان يستقبل إجابات الحين؟ يرجع null لو مفتوح، أو سبب الإغلاق
function closedReason(s, now = new Date()) {
  const st = s.settings || {};
  if (s.status !== 'published' || st.accepting === false) return 'closed';
  if (st.openAt && now < new Date(st.openAt)) return 'not_yet';
  if (st.closeAt && now >= new Date(st.closeAt)) return 'closed';
  if (st.maxResponses && s.response_count >= st.maxResponses) return 'full';
  return null;
}

function publicView(s) {
  const st = s.settings || {};
  return {
    slug: s.slug,
    title: s.title,
    program: { name: s.program_name, logo_url: s.logo_url, cover_url: s.cover_url },
    theme: { ...(s.program_theme || {}), ...(s.theme || {}) },
    schema: s.schema,
    settings: {
      showProgress: st.showProgress !== false,
      showNumber: st.showNumber !== false,
      submitLabel: st.submitLabel || '',
      confirmMessage: st.confirmMessage || '',
      redirectUrl: st.redirectUrl || '',
      closedMessage: st.closedMessage || '',
      openAt: st.openAt || null,
    },
    closed: closedReason(s),
  };
}

router.get('/forms/:slug', h(async (req, res) => {
  const s = await loadPublished(req.params.slug);
  if (!s) throw httpError(404, 'الاستبيان غير موجود أو لم يُنشر بعد.');
  res.set('Cache-Control', 'no-store');
  res.json(publicView(s));
}));

router.post('/forms/:slug/responses', h(async (req, res) => {
  const s = await loadPublished(req.params.slug);
  if (!s) throw httpError(404, 'الاستبيان غير موجود أو لم يُنشر بعد.');

  // حماية من البرامج الآلية: حقل مخفي ما يعبّيه إلا روبوت، ووقت تعبئة قصير جداً
  const startedAt = Number(req.body.startedAt) || 0;
  const seconds = startedAt ? Math.round((Date.now() - startedAt) / 1000) : null;
  if (clean(req.body.website, 200) || (seconds !== null && seconds < 3)) {
    return res.status(201).json({ ok: true, number: null });
  }

  const reason = closedReason(s);
  if (reason) throw httpError(403, reason === 'not_yet' ? 'الاستبيان لم يفتح بعد.' : 'الاستبيان لا يستقبل إجابات حالياً.');

  const result = S.validateResponse(s.schema, req.body.answers && typeof req.body.answers === 'object' ? req.body.answers : {});
  if (!result.ok) {
    throw Object.assign(httpError(400, 'فيه أسئلة تحتاج تصحيح.'), { details: { errors: result.errors } });
  }

  const emailId = S.emailItemId(s.schema, s.settings?.emailItem);
  const email = (emailId && result.answers[emailId]) || null;
  const meta = {
    seconds,
    device: /mobile|android|iphone/i.test(req.get('user-agent') || '') ? 'mobile' : 'desktop',
    embed: Boolean(req.body.embed),
  };

  const saved = await db.tx(async (c) => {
    // قفل الاستبيان عشان الترقيم والحد الأقصى يكونون دقيقين حتى مع إجابات متزامنة
    const { rows } = await c.query(
      `select response_seq, settings, (select count(*) from public.responses where survey_id = $1)::int as cnt
         from public.surveys where id = $1 for update`,
      [s.id]
    );
    const st = rows[0].settings || {};
    if (st.maxResponses && rows[0].cnt >= st.maxResponses) throw httpError(403, 'اكتمل العدد المطلوب من الإجابات، شكراً لاهتمامك.');
    if (st.onePerEmail && email) {
      const { rowCount } = await c.query(
        'select 1 from public.responses where survey_id = $1 and lower(respondent_email) = $2 limit 1', [s.id, email]);
      if (rowCount) throw httpError(409, 'هذا البريد سبق وأرسل إجابة على هذا الاستبيان.');
    }
    const n = rows[0].response_seq + 1;
    await c.query('update public.surveys set response_seq = $2 where id = $1', [s.id, n]);
    const ins = await c.query(
      `insert into public.responses (survey_id, number, version, answers, respondent_email, meta)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [s.id, n, s.published_version, result.answers, email, meta]
    );
    return { n, id: ins.rows[0].id };
  });

  // رسالة التأكيد على البريد (فشلها ما يلغي الإجابة، وتنسجّل حالتها عشان نعيد المحاولة)
  await surveyMail.sendForResponse({
    survey: s, schema: s.schema, response: { id: saved.id, answers: result.answers },
    origin: `${req.protocol}://${req.get('host')}`,
  }).catch((e) => console.error('survey mail:', e.message));

  res.status(201).json({ ok: true, number: saved.n });
}));

module.exports = { router, loadPublished };
