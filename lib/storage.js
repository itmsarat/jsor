// رفع الملفات (الشعارات والصور): Supabase Storage على Vercel، ومجلد محلي للتطوير
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const PUBLIC_BUCKET = 'public-assets';
const LOCAL_DIR = path.join(__dirname, '..', '.devdb', 'uploads');

const ALLOWED = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/gif': 'gif',
};
const MAX_BYTES = 3 * 1024 * 1024;

let supabase = null;
let bucketReady = null;

function client() {
  if (!supabase) {
    const { createClient } = require('@supabase/supabase-js');
    supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  }
  return supabase;
}

async function ensureBucket() {
  if (!bucketReady) {
    bucketReady = (async () => {
      const { data } = await client().storage.getBucket(PUBLIC_BUCKET);
      if (!data) {
        const { error } = await client().storage.createBucket(PUBLIC_BUCKET, {
          public: true,
          fileSizeLimit: MAX_BYTES,
          allowedMimeTypes: Object.keys(ALLOWED),
        });
        if (error && !/already exists/i.test(error.message)) throw error;
      }
    })().catch((e) => { bucketReady = null; throw e; });
  }
  return bucketReady;
}

// يستقبل صورة بصيغة data URL (base64) ويرجع رابطها العام
async function uploadImage(dataUrl, folder = 'misc') {
  const m = /^data:([\w/+.-]+);base64,(.+)$/s.exec(String(dataUrl || ''));
  if (!m) throw Object.assign(new Error('صيغة الصورة غير صحيحة.'), { status: 400 });
  const [, mime, b64] = m;
  const ext = ALLOWED[mime];
  if (!ext) throw Object.assign(new Error('نوع الصورة غير مدعوم (PNG, JPG, WEBP, SVG, GIF).'), { status: 400 });
  const buf = Buffer.from(b64, 'base64');
  if (buf.length > MAX_BYTES) throw Object.assign(new Error('حجم الصورة أكبر من 3 ميجا.'), { status: 400 });

  const safeFolder = String(folder).replace(/[^a-z0-9-]/gi, '') || 'misc';
  const name = `${safeFolder}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;

  if (SUPABASE_URL && SUPABASE_KEY) {
    await ensureBucket();
    const { error } = await client().storage.from(PUBLIC_BUCKET).upload(name, buf, {
      contentType: mime,
      cacheControl: '31536000',
      upsert: false,
    });
    if (error) throw error;
    return client().storage.from(PUBLIC_BUCKET).getPublicUrl(name).data.publicUrl;
  }

  // تطوير محلي
  const file = path.join(LOCAL_DIR, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  return `/uploads/${name}`;
}

module.exports = { uploadImage, LOCAL_DIR };
