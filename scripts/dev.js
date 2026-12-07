// تشغيل بيئة التطوير كاملة: قاعدة بيانات محلية + الخادم + الواجهة
// npm run dev  ثم افتح http://localhost:5173  (كلمة المرور: ADMIN_PASSWORD في .env)
require('dotenv').config();
const { spawn } = require('child_process');
const path = require('path');
const { startDevDb } = require('./dev-db');
const { migrate } = require('./migrate');

(async () => {
  // لا نلمس قاعدة البيانات الحقيقية أبداً أثناء التطوير
  delete process.env.POSTGRES_URL;
  delete process.env.POSTGRES_URL_NON_POOLING;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

  const pg = await startDevDb();
  await migrate();

  const root = path.join(__dirname, '..');
  const procs = [
    spawn(process.execPath, ['--watch', 'server.js'], { cwd: root, stdio: 'inherit', env: process.env }),
    spawn(process.execPath, [require.resolve('vite/bin/vite.js')], { cwd: root, stdio: 'inherit', env: process.env }),
  ];

  const stop = async () => {
    procs.forEach((p) => p.kill());
    await pg.stop().catch(() => {});
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
})().catch((e) => {
  console.error('❌', e);
  process.exit(1);
});
