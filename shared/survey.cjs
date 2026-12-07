// ⚠️ ملف مولَّد تلقائياً من shared/survey.js بواسطة scripts/build-shared.js، لا تعدّله
'use strict';
// قلب الاستبيانات المشترك بين المتصفح والخادم:
// أنواع الأسئلة، التنقل بين الأقسام، والتحقق من الإجابات.
// الإجابات تُحفظ بنصوص الخيارات (مو معرّفاتها) عشان التقارير والتصدير تكون مقروءة مباشرة.

const DISPLAY_TYPES = ['heading', 'image', 'video', 'divider'];
const CHOICE_TYPES = ['radio', 'checkbox', 'dropdown'];
const JUMP_TYPES = ['radio', 'dropdown', 'yesno']; // أسئلة تقدر توجّه لقسم حسب الإجابة
const INPUT_TYPES = [
  'short', 'paragraph', 'radio', 'checkbox', 'dropdown', 'yesno',
  'scale', 'rating', 'nps', 'ranking', 'grid_radio', 'grid_checkbox',
  'date', 'time', 'datetime', 'number', 'email', 'phone', 'url', 'consent',
];
const ALL_TYPES = [...INPUT_TYPES, ...DISPLAY_TYPES];

const isInput = (type) => INPUT_TYPES.includes(type);
const YES_NO = ['نعم', 'لا'];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_SA = /^(05|5)[0-9]{8}$/;
const URL_RE = /^https?:\/\/[^\s.]+\.[^\s]{2,}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const normalizePhone = (v) => String(v ?? '').replace(/[\s\-()]/g, '').replace(/^\+?966/, '0');

const labels = (list) => (list || []).map((o) => o.label);
const isEmpty = (v) =>
  v == null || v === '' || v === false ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0);

function scaleRange(item) {
  if (item.type === 'nps') return [0, 10];
  if (item.type === 'rating') return [1, clampInt(item.max, 3, 10, 5)];
  return [clampInt(item.min, 0, 1, 1), clampInt(item.max, 2, 10, 5)];
}

function clampInt(v, lo, hi, def) {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
}

// ---------- التنقل بين الأقسام ----------
// يرجع معرّف القسم التالي، أو 'submit' للإنهاء
function nextSectionId(schema, sectionIndex, answers) {
  const sections = schema.sections || [];
  const section = sections[sectionIndex];
  if (!section) return 'submit';
  // أول سؤال توجيه فيه إجابة لها وجهة محددة يحسم الوجهة
  for (const item of section.items || []) {
    if (!JUMP_TYPES.includes(item.type) || !item.jumps) continue;
    const v = answers?.[item.id];
    if (v == null || v === '') continue;
    let key = null;
    if (item.type === 'yesno') key = v === 'نعم' ? 'yes' : v === 'لا' ? 'no' : null;
    else key = (item.options || []).find((o) => o.label === v)?.id || (item.other ? '__other' : null);
    const target = key && item.jumps[key];
    if (target && target !== 'auto' && isTarget(schema, target)) return target;
  }
  const n = section.next;
  if (n && n !== 'auto' && isTarget(schema, n)) return n;
  return sections[sectionIndex + 1]?.id || 'submit';
}

const isTarget = (schema, t) => t === 'submit' || (schema.sections || []).some((s) => s.id === t);

// مسار الأقسام اللي يمر عليها المجيب حسب إجاباته (بدون تكرار حتى لو فيه حلقة)
function sectionPath(schema, answers) {
  const sections = schema.sections || [];
  const path = [];
  const seen = new Set();
  let i = 0;
  while (i >= 0 && i < sections.length && !seen.has(i)) {
    seen.add(i);
    path.push(i);
    const next = nextSectionId(schema, i, answers);
    if (next === 'submit') break;
    i = sections.findIndex((s) => s.id === next);
  }
  return path;
}

// ---------- التحقق من إجابة سؤال واحد ----------
// يرجع { value } بعد التنظيف، أو { error }
function checkItem(item, raw) {
  const t = item.type;
  const req = Boolean(item.required);

  if (isEmpty(raw) || (typeof raw === 'string' && !raw.trim())) {
    return req ? { error: t === 'consent' ? 'لازم توافق للمتابعة.' : 'هذا السؤال مطلوب.' } : { value: undefined };
  }

  switch (t) {
    case 'short':
    case 'paragraph': {
      const s = String(raw).trim();
      const max = clampInt(item.maxLength, 1, 10000, t === 'short' ? 300 : 5000);
      const min = clampInt(item.minLength, 0, 10000, 0);
      if (s.length > max) return { error: `الحد الأقصى ${max} حرف.` };
      if (s.length < min) return { error: `الحد الأدنى ${min} حرف.` };
      return { value: s };
    }
    case 'email': {
      const s = String(raw).trim().toLowerCase();
      return EMAIL.test(s) && s.length <= 200 ? { value: s } : { error: 'اكتب بريد إلكتروني صحيح.' };
    }
    case 'phone': {
      const s = normalizePhone(raw);
      return PHONE_SA.test(s) ? { value: s.startsWith('0') ? s : '0' + s } : { error: 'اكتب رقم جوال سعودي يبدأ بـ 05.' };
    }
    case 'url': {
      const s = String(raw).trim();
      return URL_RE.test(s) && s.length <= 1000 ? { value: s } : { error: 'اكتب رابط صحيح يبدأ بـ https://' };
    }
    case 'number': {
      const n = Number(String(raw).trim().replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
      if (!Number.isFinite(n)) return { error: 'اكتب رقم صحيح.' };
      if (item.integer && !Number.isInteger(n)) return { error: 'اكتب رقم صحيح بدون كسور.' };
      if (item.min !== '' && item.min != null && n < Number(item.min)) return { error: `أقل قيمة مسموحة ${item.min}.` };
      if (item.max !== '' && item.max != null && n > Number(item.max)) return { error: `أكبر قيمة مسموحة ${item.max}.` };
      return { value: n };
    }
    case 'date':
      return DATE.test(raw) ? { value: raw } : { error: 'اختر تاريخ صحيح.' };
    case 'time':
      return TIME.test(raw) ? { value: raw } : { error: 'اختر وقت صحيح.' };
    case 'datetime':
      return DATETIME.test(raw) ? { value: raw } : { error: 'اختر تاريخ ووقت صحيحين.' };
    case 'consent':
      return raw === true ? { value: true } : { error: 'لازم توافق للمتابعة.' };
    case 'yesno':
      return YES_NO.includes(raw) ? { value: raw } : { error: 'اختر نعم أو لا.' };
    case 'radio':
    case 'dropdown': {
      const s = String(raw).trim().slice(0, 500);
      if (labels(item.options).includes(s)) return { value: s };
      if (t === 'radio' && item.other && s) return { value: s }; // «أخرى» بنص حر
      return { error: 'اختر من الخيارات المتاحة.' };
    }
    case 'checkbox': {
      if (!Array.isArray(raw)) return { error: 'إجابة غير صحيحة.' };
      const opts = labels(item.options);
      const vals = [...new Set(raw.map((v) => String(v).trim().slice(0, 500)).filter(Boolean))];
      const extra = vals.filter((v) => !opts.includes(v));
      if (extra.length > (item.other ? 1 : 0)) return { error: 'اختر من الخيارات المتاحة.' };
      const min = clampInt(item.minSelect, 0, 100, 0);
      const max = clampInt(item.maxSelect, 0, 100, 0);
      if (min && vals.length < min) return { error: `اختر ${min} على الأقل.` };
      if (max && vals.length > max) return { error: `اختر ${max} كحد أقصى.` };
      if (!vals.length) return req ? { error: 'هذا السؤال مطلوب.' } : { value: undefined };
      return { value: vals };
    }
    case 'scale':
    case 'rating':
    case 'nps': {
      const [lo, hi] = scaleRange(item);
      const n = Number(raw);
      return Number.isInteger(n) && n >= lo && n <= hi ? { value: n } : { error: 'اختر قيمة من المقياس.' };
    }
    case 'ranking': {
      const opts = labels(item.options);
      if (!Array.isArray(raw) || raw.length !== opts.length || [...raw].sort().join('\u0000') !== [...opts].sort().join('\u0000')) {
        return { error: 'رتّب كل الخيارات.' };
      }
      return { value: raw.map(String) };
    }
    case 'grid_radio':
    case 'grid_checkbox': {
      if (typeof raw !== 'object' || Array.isArray(raw)) return { error: 'إجابة غير صحيحة.' };
      const rows = labels(item.rows);
      const cols = labels(item.cols);
      const out = {};
      for (const r of rows) {
        let v = raw[r];
        if (t === 'grid_radio') {
          if (v == null || v === '') continue;
          if (!cols.includes(v)) return { error: 'إجابة غير صحيحة.' };
          out[r] = v;
        } else {
          v = Array.isArray(v) ? [...new Set(v)].filter((c) => cols.includes(c)) : [];
          if (v.length) out[r] = v;
        }
      }
      if (req && Object.keys(out).length < rows.length) return { error: 'أجب على كل الصفوف.' };
      return Object.keys(out).length ? { value: out } : { value: undefined };
    }
    default:
      return { value: undefined };
  }
}

// ---------- التحقق من إجابة كاملة ----------
// يمر على الأقسام اللي فعلاً زارها المجيب فقط، ويتجاهل أي إجابة لسؤال ما ظهر له
function validateResponse(schema, answers = {}) {
  const errors = {};
  const clean = {};
  for (const si of sectionPath(schema, answers)) {
    for (const item of schema.sections[si].items || []) {
      if (!isInput(item.type)) continue;
      const r = checkItem(item, answers[item.id]);
      if (r.error) errors[item.id] = r.error;
      else if (r.value !== undefined) clean[item.id] = r.value;
    }
  }
  return { ok: Object.keys(errors).length === 0, errors, answers: clean };
}

// التحقق من قسم واحد (للمتصفح قبل الانتقال للقسم التالي)
function validateSection(section, answers = {}) {
  const errors = {};
  for (const item of section.items || []) {
    if (!isInput(item.type)) continue;
    const r = checkItem(item, answers[item.id]);
    if (r.error) errors[item.id] = r.error;
  }
  return errors;
}

// ---------- فحص الاستبيان قبل النشر ----------
function publishProblems(schema) {
  const problems = [];
  const sections = schema?.sections || [];
  const inputs = sections.flatMap((s) => (s.items || []).filter((i) => isInput(i.type)));
  if (!inputs.length) problems.push('أضف سؤال واحد على الأقل.');
  sections.forEach((s, si) => {
    (s.items || []).forEach((item, ii) => {
      const where = `القسم ${si + 1}، العنصر ${ii + 1}`;
      if (isInput(item.type) && !String(item.title || '').trim()) problems.push(`${where}: السؤال بدون عنوان.`);
      if ([...CHOICE_TYPES, 'ranking'].includes(item.type)) {
        const ls = labels(item.options).map((l) => String(l).trim());
        if (ls.length < (item.type === 'ranking' ? 2 : 1) || ls.some((l) => !l)) problems.push(`${where}: أكمل نصوص الخيارات.`);
        else if (new Set(ls).size !== ls.length) problems.push(`${where}: فيه خيارات مكررة.`);
      }
      if (item.type === 'grid_radio' || item.type === 'grid_checkbox') {
        const rs = labels(item.rows), cs = labels(item.cols);
        if (!rs.length || !cs.length || [...rs, ...cs].some((l) => !String(l).trim())) problems.push(`${where}: أكمل صفوف وأعمدة الشبكة.`);
        else if (new Set(rs).size !== rs.length || new Set(cs).size !== cs.length) problems.push(`${where}: فيه صفوف أو أعمدة مكررة.`);
      }
    });
  });
  return problems;
}

// ---------- أدوات ----------
const newId = () => Math.random().toString(36).slice(2, 10);

// يجد سؤال البريد اللي تُرسل له رسالة التأكيد (أول سؤال بريد إذا ما تحدد)
function emailItemId(schema, preferred) {
  const items = (schema?.sections || []).flatMap((s) => s.items || []);
  if (preferred && items.some((i) => i.id === preferred && i.type === 'email')) return preferred;
  return items.find((i) => i.type === 'email')?.id || null;
}

module.exports = { DISPLAY_TYPES, CHOICE_TYPES, JUMP_TYPES, INPUT_TYPES, ALL_TYPES, isInput, YES_NO, normalizePhone, scaleRange, nextSectionId, sectionPath, checkItem, validateResponse, validateSection, publishProblems, newId, emailItemId };
