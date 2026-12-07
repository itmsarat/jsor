// يولّد نسخة CommonJS من shared/survey.js عشان الخادم يستخدمها
// (الواجهة تستورد النسخة الأصلية ESM، وVercel ما يدعم require لملفات ESM)
// يشتغل تلقائياً قبل البناء والتطوير. لا تعدّل shared/survey.cjs يدوياً.
const fs = require('fs');
const path = require('path');

function buildShared() {
  const src = path.join(__dirname, '..', 'shared', 'survey.js');
  const out = path.join(__dirname, '..', 'shared', 'survey.cjs');
  const code = fs.readFileSync(src, 'utf8');
  if (/^\s*import\s/m.test(code)) throw new Error('shared/survey.js لازم ما يستورد ملفات ثانية');
  const names = [];
  const body = code.replace(/^export\s+(const|let|function)\s+([A-Za-z_$][\w$]*)/gm, (_, kind, name) => {
    names.push(name);
    return `${kind} ${name}`;
  });
  if (/^\s*export\s/m.test(body)) throw new Error('صيغة export غير مدعومة في shared/survey.js');
  const result = `// ⚠️ ملف مولَّد تلقائياً من shared/survey.js بواسطة scripts/build-shared.js، لا تعدّله\n'use strict';\n${body}\nmodule.exports = { ${names.join(', ')} };\n`;
  if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== result) fs.writeFileSync(out, result);
}

module.exports = { buildShared };
if (require.main === module) buildShared();
