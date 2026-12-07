// أدوات مشتركة لمسارات الخادم: التقاط الأخطاء وتنظيف المدخلات

const clean = (v, max) => String(v ?? '').trim().slice(0, max);

// خطأ برسالة تظهر للمستخدم مع رمز الحالة
const httpError = (status, message) => Object.assign(new Error(message), { status });

// يلتقط أخطاء الدوال async ويرجع رسالة واضحة
const h = (fn) => (req, res, next) =>
  fn(req, res, next).catch((e) => {
    if (!e.status) console.error(e);
    res.status(e.status || 500).json({
      error: e.status ? e.message : 'حدث خطأ في الخادم، حاول مرة أخرى.',
      ...(e.details ? e.details : {}),
    });
  });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuidParam = (req, res, next, id) => (UUID.test(id) ? next() : res.status(404).json({ error: 'غير موجود.' }));

const cleanUrl = (v) => {
  const s = clean(v, 1000);
  return /^(https:\/\/|\/uploads\/)/.test(s) ? s : null;
};

// ---------- الهوية البصرية ----------
const COLOR = /^#[0-9a-f]{6}$/i;
const FONTS = ['Cairo', 'Tajawal', 'IBM Plex Sans Arabic', 'Almarai', 'Noto Kufi Arabic'];
const HEADERS = ['pattern', 'solid', 'gradient', 'cover'];

function cleanTheme(t) {
  const out = {};
  if (!t || typeof t !== 'object') return out;
  for (const k of ['primary', 'secondary', 'background', 'text']) if (COLOR.test(t[k] || '')) out[k] = t[k];
  if (FONTS.includes(t.font)) out.font = t.font;
  if (HEADERS.includes(t.header)) out.header = t.header;
  return out;
}

module.exports = { clean, httpError, h, UUID, uuidParam, cleanUrl, cleanTheme, FONTS, HEADERS };
