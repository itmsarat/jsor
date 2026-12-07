// يراقب ملفات المشروع ويرفع أي تعديل تلقائياً على GitHub (commit + push)
// التشغيل: npm run sync   —   للإيقاف: Ctrl + C
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const IGNORE = /(^|[\\/])(\.git|node_modules|data)([\\/]|$)|\.env$|\.tmp$/;
const DELAY_MS = 5000; // ينتظر 5 ثواني بعد آخر حفظ قبل الرفع

const git = (cmd) => execSync(`git ${cmd}`, { cwd: ROOT, encoding: 'utf8' }).trim();

let timer = null;
let busy = false;

function sync() {
  if (busy) { schedule(); return; }
  busy = true;
  try {
    git('add -A');
    if (!git('status --porcelain')) return;
    const stamp = new Date().toLocaleString('en-GB', { hour12: false });
    git(`commit -m "تحديث تلقائي ${stamp}"`);
    git('push');
    console.log(`⬆️  تم الرفع على GitHub (${stamp})`);
  } catch (e) {
    console.error('❌ فشل الرفع:', (e.stderr || e.message).toString().trim());
  } finally {
    busy = false;
  }
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(sync, DELAY_MS);
}

fs.watch(ROOT, { recursive: true }, (_event, file) => {
  if (!file || IGNORE.test(file)) return;
  schedule();
});

console.log('👀 المراقبة شغالة — أي تعديل تحفظه بيترفع على GitHub تلقائياً. (Ctrl + C للإيقاف)');
sync(); // يرفع أي تعديلات معلّقة عند التشغيل
