// تجهيز الإجابات للعرض: الأعمدة، تنسيق القيم، التصدير
import { isInput } from '@shared/survey.js';

// أعمدة الأسئلة من كل النسخ المنشورة: الأحدث أولاً بترتيبه، ثم أي سؤال قديم انحذف
export function buildColumns(versions) {
  const cols = [];
  const seen = new Set();
  [...versions].sort((a, b) => b.version - a.version).forEach((v) => {
    (v.schema?.sections || []).forEach((s) => (s.items || []).forEach((item) => {
      if (!isInput(item.type) || seen.has(item.id)) return;
      seen.add(item.id);
      cols.push(item);
    }));
  });
  return cols;
}

export function formatValue(item, v) {
  if (v == null || v === '') return '';
  if (item?.type === 'consent') return v === true ? 'موافق' : '';
  if (Array.isArray(v)) return item?.type === 'ranking' ? v.map((x, i) => `${i + 1}. ${x}`).join('، ') : v.join('، ');
  if (typeof v === 'object') {
    return Object.entries(v).map(([r, c]) => `${r}: ${Array.isArray(c) ? c.join('، ') : c}`).join(' | ');
  }
  return String(v);
}

export const fmtDateTime = (d) => new Date(d).toLocaleString('ar-SA', { dateStyle: 'medium', timeStyle: 'short' });
export const fmtDuration = (s) => (s == null ? '' : s < 60 ? `${s} ث` : `${Math.floor(s / 60)} د ${s % 60} ث`);

// ---------- التصدير ----------
// حماية من حقن المعادلات في Excel: أي نص يبدأ بـ = + - @ يُسبق بفاصلة عليا
function safeCell(v) {
  if (typeof v === 'number') return String(v);
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportCsv(title, columns, responses) {
  const head = ['رقم الإجابة', 'التاريخ', ...columns.map((c) => c.title || 'سؤال بدون عنوان'), 'مدة التعبئة (ثانية)', 'الجهاز'];
  const rows = [...responses].sort((a, b) => a.number - b.number).map((r) => [
    r.number,
    new Date(r.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Riyadh' }),
    ...columns.map((c) => {
      const v = r.answers?.[c.id];
      return typeof v === 'number' ? v : formatValue(c, v);
    }),
    r.meta?.seconds ?? '',
    r.meta?.device === 'mobile' ? 'جوال' : r.meta?.device ? 'كمبيوتر' : '',
  ]);
  const csv = '﻿' + [head, ...rows].map((row) => row.map(safeCell).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `${title.replace(/[\\/:*?"<>|]/g, '').slice(0, 80) || 'responses'} - ${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
