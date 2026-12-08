// تبويب رسالة البريد: تشغيل/إيقاف الإرسال، محتوى الرسالة، معاينة حية، وإرسال معاينة لإيميلات يحددها المنظم
import { useEffect, useRef, useState } from 'react';
import { Mail, Power, PenLine, Eye, Send, Braces, AlertTriangle, Info } from 'lucide-react';
import { api } from '../../api.js';
import { Modal, Spinner, useToast } from '../../ui.jsx';
import RichText from './RichText.jsx';
import { Toggle } from './ItemEditor.jsx';

const INPUTS_SKIP = ['heading', 'image', 'video', 'divider'];
const stripTags = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

function Section({ icon: Icon, title, children, tone }) {
  return (
    <section className={`card space-y-4 p-6 ${tone || ''}`}>
      <h2 className="flex items-center gap-2 font-bold text-slate-900"><Icon size={18} className="text-brand-500" /> {title}</h2>
      {children}
    </section>
  );
}

export default function EmailTab({ surveyId, draft, setDraft }) {
  const toast = useToast();
  const e = draft.email || {};
  const set = (patch) => setDraft((d) => ({ ...d, email: { ...d.email, ...patch } }));
  const editor = useRef(null);
  const subjectRef = useRef(null);
  const [lastField, setLastField] = useState('body');
  const [confirmOn, setConfirmOn] = useState(false);

  const all = draft.schema.sections.flatMap((s) => s.items || []);
  const questions = all.filter((i) => !INPUTS_SKIP.includes(i.type) && stripTags(i.title));
  const recipientChoices = all.filter((i) => ['email', 'short'].includes(i.type));
  const recipient = recipientChoices.find((i) => i.id === e.emailItem) || all.find((i) => i.type === 'email');

  // إدراج متغير في مكان المؤشر (العنوان أو نص الرسالة)
  function insert(name) {
    const token = `{{${name}}}`;
    if (lastField === 'subject' && subjectRef.current) {
      const el = subjectRef.current;
      const a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
      const v = (e.subject || '').slice(0, a) + token + (e.subject || '').slice(b);
      set({ subject: v.slice(0, 200) });
      requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + token.length, a + token.length); });
    } else if (editor.current) {
      editor.current.chain().focus().insertContent(token).run();
    }
  }

  // ---------- المعاينة الحية ----------
  const [preview, setPreview] = useState(null);
  const [previewErr, setPreviewErr] = useState(null);
  useEffect(() => {
    const t = setTimeout(() => {
      api.post(`/api/admin/surveys/${surveyId}/email/preview`, { email: { ...e, enabled: true }, schema: draft.schema, title: draft.title, theme: draft.theme })
        .then((p) => { setPreview(p); setPreviewErr(null); })
        .catch((err) => setPreviewErr(err.message));
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surveyId, JSON.stringify(e), draft.title, JSON.stringify(draft.theme), draft.schema]);

  // ---------- إرسال معاينة ----------
  const [to, setTo] = useState(() => localStorage.getItem('email_preview_to') || '');
  const [sending, setSending] = useState(false);
  async function sendPreview() {
    setSending(true);
    try {
      localStorage.setItem('email_preview_to', to);
      const r = await api.post(`/api/admin/surveys/${surveyId}/email/test`, {
        to, email: { ...e, enabled: true }, schema: draft.schema, title: draft.title, theme: draft.theme,
      });
      toast(`انرسلت المعاينة إلى: ${r.sent.join('، ')}`);
      if (r.failed?.length) toast(`ما انرسلت إلى: ${r.failed.map((f) => f.to).join('، ')}`, 'error');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSending(false);
    }
  }

  function toggleEnabled(on) {
    if (on) setConfirmOn(true);
    else { set({ enabled: false }); toast('تم إيقاف إرسال الرسائل'); }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-6">
        {/* التشغيل */}
        <Section icon={Power} title="إرسال الرسالة للمشاركين"
          tone={e.enabled ? '!border-emerald-300 bg-emerald-50/40' : ''}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Toggle label={e.enabled ? 'مفعّل: كل من يعبّي الاستبيان توصله الرسالة' : 'مقفل: ما تنرسل أي رسالة'}
              checked={Boolean(e.enabled)} onChange={toggleEnabled} />
            <span className={`chip ${e.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
              {e.enabled ? 'مفعّل' : 'مقفل'}
            </span>
          </div>
          <p className="flex items-start gap-2 text-xs leading-6 text-slate-500">
            <Info size={14} className="mt-1 shrink-0" />
            التفعيل يسري مباشرة على الإجابات الجديدة فقط (بدون ما تحتاج «نشر»)، وما ينرسل شي للي عبّوا قبل. رابط الاستبيان ما يتغير.
          </p>
          {!recipient && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs leading-6 text-amber-800">
              <AlertTriangle size={14} className="mt-1 shrink-0" />
              ما فيه سؤال «بريد إلكتروني» في الاستبيان، فما راح تنرسل رسائل حتى لو فعّلت.
            </p>
          )}
        </Section>

        {/* المحتوى */}
        <Section icon={PenLine} title="محتوى الرسالة">
          <label className="block">
            <span className="label">ترسل الرسالة لبريد المجيب في سؤال</span>
            <select className="input" value={recipient?.id || ''} onChange={(ev) => set({ emailItem: ev.target.value || null })}>
              {!recipient && <option value="">— لا يوجد سؤال بريد —</option>}
              {recipientChoices.map((i) => <option key={i.id} value={i.id}>{stripTags(i.title) || 'سؤال بدون عنوان'}{i.type === 'short' ? ' (إجابة قصيرة)' : ''}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">اسم المرسل</span>
            <input className="input" maxLength={80} value={e.fromName || ''} placeholder="(اسم البرنامج)"
              onChange={(ev) => set({ fromName: ev.target.value })} />
          </label>
          <label className="block">
            <span className="label">عنوان الرسالة</span>
            <input ref={subjectRef} className="input" maxLength={200} value={e.subject || ''} onFocus={() => setLastField('subject')}
              onChange={(ev) => set({ subject: ev.target.value })} />
          </label>
          <div onFocusCapture={() => setLastField('body')}>
            <span className="label">نص الرسالة</span>
            <RichText value={e.body} onChange={(body) => set({ body })} onEditor={(ed) => { editor.current = ed; }} placeholder="اكتب نص الرسالة…" />
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-600">
              <Braces size={14} /> إدراج متغير في {lastField === 'subject' ? 'العنوان' : 'النص'} (يتبدّل بإجابة الشخص):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['الاستبيان', 'البرنامج', ...questions.map((q) => stripTags(q.title))].map((n, k) => (
                <button key={n + k} type="button" onMouseDown={(ev) => ev.preventDefault()} onClick={() => insert(n)}
                  className="max-w-[220px] truncate rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-brand-400 hover:text-brand-600">
                  {n}
                </button>
              ))}
            </div>
          </div>
        </Section>

        {/* إرسال معاينة */}
        <Section icon={Send} title="إرسال معاينة لإيميلاتك">
          <p className="text-xs leading-6 text-slate-500">
            تنرسل فقط للإيميلات اللي تكتبها هنا (حتى ٥، افصل بينها بفاصلة)، بإجابات وهمية وعنوان يبدأ بـ«[معاينة]». ما تروح لأي مشارك، وتشتغل حتى لو الإرسال مقفل.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className="input flex-1" dir="ltr" value={to} placeholder="name@example.com, other@example.com"
              onChange={(ev) => setTo(ev.target.value)} />
            <button className="btn-primary shrink-0" disabled={sending || !to.trim()} onClick={sendPreview}>
              {sending ? <Spinner /> : <Send size={16} />} إرسال معاينة
            </button>
          </div>
        </Section>
      </div>

      {/* المعاينة */}
      <div className="lg:sticky lg:top-6 lg:self-start">
        <div className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-500"><Eye size={16} /> كذا بتوصل الرسالة (بإجابات وهمية)</div>
        <div className="card overflow-hidden">
          <div className="space-y-1 border-b border-slate-100 bg-slate-50 px-4 py-3 text-sm">
            <div><span className="text-slate-400">من: </span><span className="font-semibold">{preview?.fromName || '…'}</span></div>
            <div><span className="text-slate-400">العنوان: </span><span className="font-semibold">{preview?.subject || '…'}</span></div>
          </div>
          {previewErr ? <div className="p-6 text-sm text-red-600">{previewErr}</div> : (
            <iframe title="معاينة الرسالة" sandbox="" srcDoc={preview?.html || ''} className="h-[640px] w-full bg-[#F4F6F8]" />
          )}
        </div>
      </div>

      <Modal open={confirmOn} onClose={() => setConfirmOn(false)} title="تفعيل إرسال الرسائل؟">
        <div className="space-y-3 text-sm leading-7 text-slate-700">
          <p className="flex items-start gap-2"><Mail size={16} className="mt-1.5 shrink-0 text-brand-500" />
            من الآن، كل شخص يعبّي الاستبيان بتوصله هذي الرسالة على بريده.</p>
          <p>تأكد إنك راجعت النص وجرّبت «إرسال معاينة» قبل.</p>
        </div>
        <div className="mt-5 flex gap-2">
          <button className="btn-primary flex-1" onClick={() => { setConfirmOn(false); set({ enabled: true }); toast('تم تفعيل الإرسال'); }}>نعم، فعّل الإرسال</button>
          <button className="btn-secondary flex-1" onClick={() => setConfirmOn(false)}>إلغاء</button>
        </div>
      </Modal>
    </div>
  );
}
