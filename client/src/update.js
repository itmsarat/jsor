// اكتشاف نسخة جديدة من الموقع: لما ننشر تحديث، الصفحة المفتوحة تعرف وتعرض زر التحديث
const current = () => document.querySelector('script[type="module"][src*="/assets/"]')?.getAttribute('src');

async function latest() {
  const r = await fetch('/?_v=' + Date.now(), { cache: 'no-store' });
  const html = await r.text();
  return /<script[^>]+type="module"[^>]+src="([^"]+)"/.exec(html)?.[1] || null;
}

export function watchForUpdates(onUpdate) {
  const mine = current();
  if (!mine) return () => {}; // وضع التطوير
  let found = false;
  const check = async () => {
    if (found || document.visibilityState !== 'visible') return;
    try {
      const v = await latest();
      if (v && v !== mine) { found = true; onUpdate(); }
    } catch { /* بدون إنترنت: نحاول لاحقاً */ }
  };
  const timer = setInterval(check, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
  check();
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', check);
    window.removeEventListener('focus', check);
  };
}

// لو ملف من النسخة القديمة ما عاد موجود (بعد النشر)، نعيد تحميل الصفحة مرة وحدة
window.addEventListener('vite:preloadError', (e) => {
  if (sessionStorage.getItem('reloaded_for_update')) return;
  e.preventDefault();
  sessionStorage.setItem('reloaded_for_update', '1');
  window.location.reload();
});
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('reloaded_for_update'), 10000));
