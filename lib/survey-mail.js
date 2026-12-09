// رسائل تأكيد الاستبيانات: القالب، المتغيرات، الإرسال، وتسجيل الحالة على كل إجابة
// ملاحظة: الرسالة لا تحتوي رقم الإجابة أبداً (طلب صريح من الجمعية)
const db = require('./db');
const { sendMail, mailEnabled } = require('./mailer');
const S = require('../shared/survey.cjs');

const EMAILISH = /بريد|ايميل|إيميل|ئيميل|e-?mail/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const DEFAULT_EMAIL = {
  enabled: false, // مقفل افتراضياً: ما يرسل شي إلا إذا فعّله المنظم بنفسه
  subject: 'تم استلام مشاركتك في {{الاستبيان}}',
  body:
    '<p>مرحباً،</p>' +
    '<p>شكراً لك على مشاركتك في <strong>{{الاستبيان}}</strong> ضمن {{البرنامج}}.</p>' +
    '<p>تم استلام إجابتك بنجاح، وسيتواصل معك فريق البرنامج عند الحاجة.</p>' +
    '<p>مع خالص التحية،<br>فريق {{البرنامج}}<br>جمعية مسارات الشبابية</p>',
  fromName: '',
  emailItem: null,
};

const emailConfig = (email) => ({ ...DEFAULT_EMAIL, ...(email && typeof email === 'object' ? email : {}) });

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// تنظيف نص الرسالة (يكتبه المنظم في المحرر) من أي كود
function sanitize(html) {
  return String(html || '')
    .replace(/<(script|style|iframe|object|embed|form|input|button|svg|math)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|form|input|button|meta|link|base)[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*("|')\s*(javascript|data|vbscript):[^"']*\2/gi, '$1="#"');
}

const items = (schema) => (schema?.sections || []).flatMap((s) => s.items || []);
const norm = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

function formatAnswer(item, v) {
  if (v == null || v === '') return '';
  if (item.type === 'consent') return v === true ? 'موافق' : '';
  if (Array.isArray(v)) return v.join('، ');
  if (typeof v === 'object') return Object.entries(v).map(([r, c]) => `${r}: ${[].concat(c).join('، ')}`).join(' | ');
  return String(v);
}

// السؤال اللي نرسل لبريده: المحدد في الإعدادات، أو أول سؤال من نوع «بريد إلكتروني»
function recipientItem(schema, cfg) {
  const all = items(schema);
  return all.find((i) => i.id === cfg.emailItem && ['email', 'short'].includes(i.type)) || all.find((i) => i.type === 'email')
    || all.find((i) => i.type === 'short' && EMAILISH.test(norm(i.title))) || null; // سؤال «إجابة قصيرة» عنوانه فيه بريد/إيميل
}

function recipientFor(schema, cfg, answers) {
  const item = recipientItem(schema, cfg);
  const v = item ? String(answers?.[item.id] ?? '').trim().toLowerCase() : '';
  return EMAIL_RE.test(v) && v.length <= 200 ? v : null;
}

// يستبدل {{الاستبيان}} و{{البرنامج}} و{{عنوان أي سؤال}} بالقيم
function fill(text, ctx, { html }) {
  const vars = new Map([['الاستبيان', ctx.title], ['البرنامج', ctx.programName]]);
  items(ctx.schema).forEach((i) => {
    if (S.isInput(i.type) && i.title) vars.set(norm(i.title), formatAnswer(i, ctx.answers?.[i.id]));
  });
  return String(text || '').replace(/\{\{([^{}]{1,300})\}\}/g, (m, key) => {
    const k = norm(key.replace(/<[^>]*>/g, ''));
    if (!vars.has(k)) return m;
    const v = vars.get(k);
    return html ? esc(v).replace(/\n/g, '<br>') : v;
  });
}

function render(ctx, cfg) {
  const t = { primary: '#1A8CB3', secondary: '#F7B217', ...(ctx.theme || {}) };
  const logo = ctx.logoUrl ? (ctx.logoUrl.startsWith('/') ? ctx.origin + ctx.logoUrl : ctx.logoUrl) : `${ctx.origin}/masarat-logo.png`;
  const subject = fill(cfg.subject || DEFAULT_EMAIL.subject, ctx, { html: false });
  const body = fill(sanitize(cfg.body || DEFAULT_EMAIL.body), ctx, { html: true });
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#F4F6F8;font-family:Tahoma,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F8;padding:28px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #E5E7EB;">
<tr><td style="background:${esc(t.primary)};padding:26px 24px;text-align:center;">
<div style="display:inline-block;background:#ffffff;border-radius:14px;padding:8px;"><img src="${esc(logo)}" alt="${esc(ctx.programName)}" height="52" style="display:block;border:0;max-width:160px;"></div>
<div style="color:#ffffff;font-size:14px;margin-top:10px;font-weight:bold;">${esc(ctx.programName)}</div>
</td></tr>
<tr><td dir="rtl" style="padding:30px 28px;text-align:right;color:#1F2937;font-size:15px;line-height:1.9;">${body}</td></tr>
<tr><td style="border-top:4px solid ${esc(t.secondary)};background:#FAFAFA;padding:16px 24px;text-align:center;color:#9CA3AF;font-size:12px;line-height:1.7;">
جمعية مسارات الشبابية<br>هذه رسالة تلقائية، يرجى عدم الرد عليها.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, html };
}

// بيانات الاستبيان اللازمة للرسالة
async function loadContext(surveyId) {
  const { rows } = await db.query(
    `select s.id, s.title, s.email, s.theme, s.settings, p.name as program_name, p.logo_url, p.theme as program_theme
       from public.surveys s join public.programs p on p.id = s.program_id where s.id = $1`, [surveyId]);
  return rows[0] || null;
}

const setStatus = (responseId, status, to, error) =>
  db.query(
    `update public.responses set meta = meta || jsonb_build_object('email', $2::text, 'email_to', $3::text, 'email_error', $4::text, 'email_at', now())
      where id = $1`,
    [responseId, status, to, error ? String(error).slice(0, 300) : null]
  );

/**
 * يرسل رسالة التأكيد لإجابة وحدة ويسجّل النتيجة عليها.
 * يرجع: 'sent' | 'failed' | 'no_email' | 'disabled'
 */
/**
 * يرسل رسالة الاستبيان (بإعداداته المحفوظة) لصاحب إجابة وحدة. ما يسجّل شي.
 * يرجع: { status: 'sent' | 'failed' | 'no_email', to, error }
 */
async function deliver({ survey, schema, answers, origin, to }) {
  const cfg = emailConfig(survey.email);
  to = to || recipientFor(schema, cfg, answers);
  if (!to) return { status: 'no_email', to: null };
  const ctx = {
    title: survey.title, programName: survey.program_name, logoUrl: survey.logo_url,
    theme: { ...(survey.program_theme || {}), ...(survey.theme || {}) }, schema, answers, origin,
  };
  try {
    const { subject, html } = render(ctx, cfg);
    await sendMail({ to, subject, html, fromName: cfg.fromName || survey.program_name });
    return { status: 'sent', to };
  } catch (e) {
    console.error('❌ فشل إرسال رسالة الاستبيان:', e.message);
    return { status: 'failed', to, error: e.message };
  }
}

async function sendForResponse({ survey, schema, response, origin }) {
  if (!emailConfig(survey.email).enabled || !mailEnabled) return 'disabled';
  const r = await deliver({ survey, schema, answers: response.answers, origin });
  await setStatus(response.id, r.status, r.to, r.error);
  return r.status;
}

// كل الإيميلات المكتوبة في إجابات شخص (في أي سؤال)
const emailsIn = (answers) => Object.values(answers || {})
  .filter((v) => typeof v === 'string').map((v) => v.trim().toLowerCase()).filter((v) => EMAIL_RE.test(v));

module.exports = { emailsIn, EMAILISH, deliver, DEFAULT_EMAIL, emailConfig, render, recipientFor, recipientItem, sendForResponse, loadContext, sanitize, EMAIL_RE };
