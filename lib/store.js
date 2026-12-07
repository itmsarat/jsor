// التخزين: على Vercel يستخدم Supabase، وعلى جهازك يستخدم ملف data/candidates.json
const fs = require('fs');
const path = require('path');

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const toCode = (id) => 'JSR-' + (100 + Number(id));

if (SUPABASE_URL && SUPABASE_KEY) {
  const { createClient } = require('@supabase/supabase-js');
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false },
  });

  let pathCache = null;

  const fromRow = (r) => ({
    id: toCode(r.id),
    name: r.name,
    role: r.role,
    organization: r.organization,
    bio: r.bio,
    phone: r.phone,
    email: r.email || '',
    createdAt: String(r.created_at).split('T')[0],
  });

  module.exports = {
    async add({ name, role, organization, bio, phone, email }) {
      const insert = (row) => supabase.from('candidates').insert(row).select().single();
      let { data, error } = await insert({ name, role, organization, bio, phone, email });
      // احتياط: لو عمود email ما انضاف بعد، احفظ الترشيح بدونه بدل ما يضيع
      if (error && /email/.test(error.message || '')) {
        console.error('⚠️ عمود email غير موجود — حُفظ الترشيح بدون البريد.');
        ({ data, error } = await insert({ name, role, organization, bio, phone }));
      }
      if (error) throw error;
      return fromRow(data);
    },
    async all() {
      const { data, error } = await supabase
        .from('candidates')
        .select('*')
        .order('id', { ascending: false });
      if (error) throw error;
      return data.map(fromRow);
    },
    // الرابط السري للوحة المنظمين (من جدول admin_settings)
    async getAdminPath() {
      const now = Date.now();
      if (pathCache && pathCache.exp > now) return pathCache.value;
      const { data, error } = await supabase
        .from('admin_settings')
        .select('admin_path')
        .eq('id', 1)
        .maybeSingle();
      if (error) throw error;
      const value = data ? data.admin_path : null;
      pathCache = { value, exp: now + 60 * 1000 };
      return value;
    },
    // التحقق من كلمة المرور داخل قاعدة البيانات (مشفّرة bcrypt)
    async verifyAdminPassword(password) {
      const { data, error } = await supabase.rpc('verify_admin_password', { p_password: password });
      if (error) throw error;
      return data === true;
    },
    async setAdminPassword(password) {
      const { error } = await supabase.rpc('set_admin_password', { p_password: password });
      if (error) throw error;
    },
  };
} else {
  if (process.env.VERCEL) {
    console.error('❌ Supabase غير مربوط — الترشيحات لن تُحفظ على Vercel.');
  }
  const DATA_DIR = path.join(__dirname, '..', 'data');
  const DATA_FILE = path.join(DATA_DIR, 'candidates.json');

  const read = () => {
    try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { return []; }
  };

  module.exports = {
    async add(candidate) {
      const list = read();
      const item = {
        id: toCode(list.length + 1),
        ...candidate,
        createdAt: new Date().toISOString().split('T')[0],
      };
      list.unshift(item);
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DATA_FILE + '.tmp', JSON.stringify(list, null, 2), 'utf8');
      fs.renameSync(DATA_FILE + '.tmp', DATA_FILE);
      return item;
    },
    async all() {
      return read();
    },
    // على جهازك: الرابط وكلمة المرور من ملف .env
    async getAdminPath() {
      return process.env.ADMIN_PATH || null;
    },
    async verifyAdminPassword(password) {
      return Boolean(process.env.ADMIN_PASSWORD) && password === process.env.ADMIN_PASSWORD;
    },
    async setAdminPassword(password) {
      process.env.ADMIN_PASSWORD = password; // على جهازك: للتجربة فقط حتى إعادة التشغيل
    },
  };
}
