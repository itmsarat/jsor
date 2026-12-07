require('dotenv').config();
const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'candidates.json');

if (!ADMIN_PASSWORD) {
  console.warn('⚠️  ADMIN_PASSWORD غير محدد في ملف .env — لوحة المنظمين لن تعمل.');
}

app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- التخزين ----------
function readCandidates() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeCandidates(list) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(list, null, 2), 'utf8');
  fs.renameSync(tmp, DATA_FILE);
}

// ---------- استقبال الترشيحات ----------
const ROLES = ['خبير', 'موهوب', 'ممارس'];
const clean = (v, max) => String(v ?? '').trim().slice(0, max);

app.post('/api/candidates', (req, res) => {
  const name = clean(req.body.name, 150);
  const role = clean(req.body.role, 20);
  const organization = clean(req.body.organization, 200) || 'مستقل';
  const bio = clean(req.body.bio, 400) || 'لم يتم إضافة نبذة مسبقة.';
  const phone = clean(req.body.phone, 20).replace(/[\s\-()]/g, '');

  if (!name) return res.status(400).json({ error: 'الاسم الكامل مطلوب.' });
  if (!ROLES.includes(role)) return res.status(400).json({ error: 'الصفة غير صحيحة.' });
  if (!/^(05|5)[0-9]{8}$/.test(phone)) {
    return res.status(400).json({ error: 'يرجى كتابة رقم جوال سعودي يبدأ بـ 05 أو 5' });
  }

  const list = readCandidates();
  const candidate = {
    id: 'JSR-' + (101 + list.length),
    name, role, organization, bio, phone,
    createdAt: new Date().toISOString().split('T')[0],
  };
  list.unshift(candidate);
  writeCandidates(list);
  res.status(201).json({ ok: true, id: candidate.id });
});

// ---------- لوحة المنظمين ----------
const sessions = new Map(); // token -> expiry
const SESSION_MS = 2 * 60 * 60 * 1000;

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

app.post('/api/admin/login', (req, res) => {
  if (!ADMIN_PASSWORD || !safeEqual(req.body.password || '', ADMIN_PASSWORD)) {
    return res.status(401).json({ error: 'رمز المرور غير صحيح.' });
  }
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_MS);
  res.json({ token });
});

function requireAdmin(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const exp = sessions.get(token);
  if (!exp || exp < Date.now()) {
    sessions.delete(token);
    return res.status(401).json({ error: 'غير مصرح.' });
  }
  next();
}

app.get('/api/admin/candidates', requireAdmin, (req, res) => {
  res.json(readCandidates());
});

app.listen(PORT, () => {
  console.log(`✅ الموقع يعمل على http://localhost:${PORT}`);
});
