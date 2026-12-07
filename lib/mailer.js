// يرسل رسالة تأكيد للمرشّح من بريد المنظمة (Microsoft 365 عبر Microsoft Graph — مجاني)
// القالب: views/email.html — عدّل النص والتنسيق منه مباشرة
const fs = require('fs');
const path = require('path');

const { MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET, MAIL_FROM, MAIL_FROM_NAME } = process.env;
const enabled = Boolean(MS_TENANT_ID && MS_CLIENT_ID && MS_CLIENT_SECRET && MAIL_FROM);
// اسم المرسل (لو انحفظ مشوّه بعلامات ؟ نرجع للاسم الافتراضي)
const FROM_NAME = MAIL_FROM_NAME && !MAIL_FROM_NAME.includes('?') ? MAIL_FROM_NAME : 'إيدياثون جسور';

const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function render(candidate) {
  const tpl = fs.readFileSync(path.join(__dirname, '..', 'views', 'email.html'), 'utf8');
  const vars = {
    name: candidate.name,
    role: candidate.role,
    organization: candidate.organization,
    phone: candidate.phone,
    email: candidate.email,
    id: candidate.id,
    date: candidate.createdAt,
  };
  const html = tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (k in vars ? escapeHtml(vars[k]) : m));
  const subjectMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
  const subject = subjectMatch ? subjectMatch[1].trim() : 'تم استلام ترشيحك';
  return { html, subject };
}

// توكن Microsoft (يُحفظ مؤقتاً لحد ما تنتهي صلاحيته)
let cached = null;
async function getToken() {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const res = await fetch(`https://login.microsoftonline.com/${MS_TENANT_ID}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: MS_CLIENT_ID,
      client_secret: MS_CLIENT_SECRET,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials',
    }),
    signal: AbortSignal.timeout(8000),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`token: ${data.error_description || data.error || res.status}`);
  cached = { token: data.access_token, exp: Date.now() + data.expires_in * 1000 };
  return cached.token;
}

async function sendConfirmation(candidate) {
  if (!enabled) {
    console.warn('✉️  إعدادات Microsoft غير مكتملة — لم تُرسل رسالة التأكيد.');
    return false;
  }
  try {
    const { html, subject } = render(candidate);
    const token = await getToken();
    const res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(MAIL_FROM)}/sendMail`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: {
          subject,
          body: { contentType: 'HTML', content: html },
          from: { emailAddress: { address: MAIL_FROM, name: FROM_NAME } },
          toRecipients: [{ emailAddress: { address: candidate.email, name: candidate.name } }],
        },
        saveToSentItems: true,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`sendMail ${res.status}: ${await res.text()}`);
    return true;
  } catch (e) {
    console.error('❌ فشل إرسال الإيميل:', e.message);
    return false;
  }
}

module.exports = { sendConfirmation };
