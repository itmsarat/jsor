// يرسل رسالة تأكيد للمرشّح من بريد info عبر SMTP (مجاني)
// القالب: views/email.html — عدّل النص والتنسيق منه مباشرة
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM_NAME } = process.env;
const enabled = Boolean(SMTP_HOST && SMTP_USER && SMTP_PASS);

const port = Number(SMTP_PORT) || 465;
const transporter = enabled
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 8000,
    })
  : null;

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

async function sendConfirmation(candidate) {
  if (!enabled) {
    console.warn('✉️  إعدادات SMTP غير موجودة — لم تُرسل رسالة التأكيد.');
    return false;
  }
  try {
    const { html, subject } = render(candidate);
    await transporter.sendMail({
      from: { name: MAIL_FROM_NAME || 'إيدياثون جسور', address: SMTP_USER },
      to: candidate.email,
      subject,
      html,
    });
    return true;
  } catch (e) {
    console.error('❌ فشل إرسال الإيميل:', e.message);
    return false;
  }
}

module.exports = { sendConfirmation };
