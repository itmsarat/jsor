// التخزين: على Vercel يستخدم Upstash Redis، وعلى جهازك يستخدم ملف data/candidates.json
const fs = require('fs');
const path = require('path');

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

if (REDIS_URL && REDIS_TOKEN) {
  const { Redis } = require('@upstash/redis');
  const redis = new Redis({ url: REDIS_URL, token: REDIS_TOKEN });
  const LIST = 'jsor:candidates';
  const COUNTER = 'jsor:counter';

  module.exports = {
    async add(candidate) {
      const n = await redis.incr(COUNTER);
      const item = { id: 'JSR-' + (100 + n), ...candidate };
      await redis.lpush(LIST, JSON.stringify(item));
      return item;
    },
    async all() {
      const rows = await redis.lrange(LIST, 0, -1);
      return rows.map((r) => (typeof r === 'string' ? JSON.parse(r) : r));
    },
  };
} else {
  if (process.env.VERCEL) {
    console.error('❌ لا توجد قاعدة بيانات Redis مربوطة — الترشيحات لن تُحفظ على Vercel.');
  }
  const DATA_DIR = path.join(__dirname, '..', 'data');
  const DATA_FILE = path.join(DATA_DIR, 'candidates.json');

  const read = () => {
    try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { return []; }
  };

  module.exports = {
    async add(candidate) {
      const list = read();
      const item = { id: 'JSR-' + (101 + list.length), ...candidate };
      list.unshift(item);
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DATA_FILE + '.tmp', JSON.stringify(list, null, 2), 'utf8');
      fs.renameSync(DATA_FILE + '.tmp', DATA_FILE);
      return item;
    },
    async all() {
      return read();
    },
  };
}
