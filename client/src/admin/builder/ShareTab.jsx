// تبويب المشاركة: الرابط التلقائي، QR Code، كود التضمين
import { useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Copy, ExternalLink, Download, LinkHorizontal, QrCode, CodeXml, Pencil, Check, MessageCircle, Send } from 'lucide-react';
import { api } from '../../api.js';
import { Spinner, useToast } from '../../ui.jsx';

function copy(text, toast) {
  navigator.clipboard.writeText(text).then(() => toast('تم النسخ'), () => toast('تعذر النسخ', 'error'));
}

export default function ShareTab({ survey, onSurvey, primary }) {
  const toast = useToast();
  const url = `${window.location.origin}/f/${survey.slug}`;
  const qrRef = useRef(null);
  const [editing, setEditing] = useState(false);
  const [slug, setSlug] = useState(survey.slug);
  const [busy, setBusy] = useState(false);
  const embed = `<iframe src="${url}?embed=1" width="100%" height="900" style="border:0;max-width:760px" title="${survey.title.replace(/"/g, '')}"></iframe>`;

  async function saveSlug() {
    setBusy(true);
    try {
      onSurvey(await api.put(`/api/admin/surveys/${survey.id}/slug`, { slug }));
      setEditing(false);
      toast('تم تغيير الرابط');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  function downloadQr() {
    const canvas = qrRef.current?.querySelector('canvas');
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `qr-${survey.slug}.png`;
    a.click();
  }

  if (!survey.published_version) {
    return (
      <div className="card flex flex-col items-center p-10 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-500"><Send size={26} /></div>
        <h3 className="font-bold text-slate-900">انشر الاستبيان أول</h3>
        <p className="mt-1 max-w-sm text-sm text-slate-500">الرابط جاهز: <span dir="ltr" className="font-mono">{url}</span>، لكنه يشتغل للناس بعد ما تضغط «نشر» فوق.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {survey.status === 'closed' && (
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">الاستقبال متوقف حالياً. الرابط يفتح لكن يعرض رسالة الإغلاق.</div>
      )}

      <section className="card space-y-4 p-6">
        <h2 className="flex items-center gap-2 font-bold text-slate-900"><LinkHorizontal size={18} className="text-brand-500" /> رابط الاستبيان</h2>
        {!editing ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1 truncate rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono text-sm" dir="ltr">{url}</div>
            <button className="btn-primary" onClick={() => copy(url, toast)}><Copy size={16} /> نسخ</button>
            <a className="btn-secondary" href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} /> فتح</a>
            {survey.published_version > 0
              ? <span className="w-full text-xs text-slate-500">🔒 الرابط ثابت بعد النشر ولا يتغير.</span>
              : <button className="btn-ghost" onClick={() => setEditing(true)}><Pencil size={16} /> تخصيص</button>}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm" dir="ltr">
              <span className="text-slate-400">{window.location.host}/f/</span>
              <input className="min-w-0 flex-1 py-2.5 outline-none" value={slug} autoFocus maxLength={40}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                onKeyDown={(e) => e.key === 'Enter' && saveSlug()} />
            </div>
            <button className="btn-primary" disabled={busy || slug === survey.slug} onClick={saveSlug}>{busy ? <Spinner /> : <Check size={16} />} حفظ</button>
            <button className="btn-ghost" onClick={() => { setEditing(false); setSlug(survey.slug); }}>إلغاء</button>
            <p className="w-full text-xs text-slate-500">حروف إنجليزية صغيرة وأرقام وشرطة فقط. تنبيه: الرابط القديم يتوقف عن العمل.</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <a className="btn-secondary !py-2 text-xs" target="_blank" rel="noreferrer"
            href={`https://wa.me/?text=${encodeURIComponent(`${survey.title}\n${url}`)}`}>
            <MessageCircle size={15} /> مشاركة في واتساب
          </a>
          <a className="btn-secondary !py-2 text-xs" target="_blank" rel="noreferrer"
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(survey.title)}&url=${encodeURIComponent(url)}`}>
            مشاركة في X
          </a>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
        <section className="card flex flex-col items-center gap-4 p-6">
          <h2 className="flex items-center gap-2 self-start font-bold text-slate-900"><QrCode size={18} className="text-brand-500" /> رمز QR</h2>
          <div ref={qrRef} className="rounded-2xl border border-slate-100 bg-white p-3">
            <QRCodeCanvas value={url} size={512} level="M" marginSize={2} fgColor={primary || '#0f172a'} style={{ width: 200, height: 200 }} />
          </div>
          <button className="btn-secondary w-full" onClick={downloadQr}><Download size={16} /> تحميل الصورة</button>
          <p className="text-center text-xs text-slate-500">للمطبوعات والعروض: يفتح الاستبيان مباشرة بالجوال.</p>
        </section>

        <section className="card space-y-3 p-6">
          <h2 className="flex items-center gap-2 font-bold text-slate-900"><CodeXml size={18} className="text-brand-500" /> تضمين في موقع</h2>
          <p className="text-sm text-slate-500">انسخ الكود وألصقه في أي صفحة (موقع الجمعية، Google Sites، ووردبريس…).</p>
          <textarea readOnly className="input h-28 font-mono text-xs" dir="ltr" value={embed} onFocus={(e) => e.target.select()} />
          <button className="btn-secondary" onClick={() => copy(embed, toast)}><Copy size={16} /> نسخ الكود</button>
        </section>
      </div>
    </div>
  );
}
