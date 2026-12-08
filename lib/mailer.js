// يرسل رسالة تأكيد للمرشّح من Gmail (مجاني — حتى 500 رسالة يومياً)
// القالب: views/email.html — عدّل النص والتنسيق منه مباشرة
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

// تنظيف القيم من أي رموز مخفية (مثل BOM) أو مسافات
const tidy = (v) => (v || '').replace(/[﻿​-‏]/g, '').trim();
const GMAIL_USER = tidy(process.env.GMAIL_USER);
const GMAIL_APP_PASSWORD = tidy(process.env.GMAIL_APP_PASSWORD);
const enabled = Boolean(GMAIL_USER && GMAIL_APP_PASSWORD);
const FROM_NAME = 'إيدياثون جسور';

const transporter = enabled
  ? nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD.replace(/\s+/g, '') },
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
    console.warn('✉️  إعدادات Gmail غير مكتملة — لم تُرسل رسالة التأكيد.');
    return false;
  }
  try {
    const { html, subject } = render(candidate);
    await transporter.sendMail({
      from: { name: FROM_NAME, address: GMAIL_USER },
      to: candidate.email,
      subject,
      html,
    });
    return true;
  } catch (e) {
    console.error('❌ فشل إرسال الإيميل:', e.message);    return false;
  }
}

// إرسال عام (لرسائل الاستبيانات). يرمي خطأ لو فشل، عشان المستدعي يسجّل الحالة
async function sendMail({ to, subject, html, fromName }) {
  if (!enabled) throw new Error('إعدادات Gmail غير مكتملة على الخادم.');
  await transporter.sendMail({
    from: { name: String(fromName || 'جمعية مسارات الشبابية').replace(/["<>\r\n]/g, '').slice(0, 80), address: GMAIL_USER },
    to,
    subject: String(subject || '').replace(/[\r\n]+/g, ' ').slice(0, 200),
    html,
  });
}

module.exports = { sendConfirmation, sendMail, mailEnabled: enabled };
