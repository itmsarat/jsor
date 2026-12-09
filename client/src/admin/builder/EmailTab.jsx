// تبويب رسالة البريد: تشغيل/إيقاف الإرسال، محتوى الرسالة، معاينة حية، وإرسال معاينة لإيميلات يحددها المنظم
import { useEffect, useRef, useState } from 'react';
import { Mail, Power, PenLine, Eye, Send, AlertTriangle, Info, Users, AtSign } from 'lucide-react';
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

// إرسال الرسالة لجميع المسجلين: تأكيد، ثم دفعات صغيرة مع شريط تقدّم، ويكمل من حيث وقف لو انقطع
function SendAll({ surveyId, flush }) {
  const toast = useToast();
  const key = `bulk_run_${surveyId}`;
  const [aud, setAud] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [run, setRun] = useState(null); // { sent, no_email, duplicate, failed, remaining, error, active }
  const [unfinished, setUnfinished] = useState(() => Boolean(localStorage.getItem(key)));
  const stop = useRef(false);

  async function open() {
    setLoading(true);
    try {
      await flush?.();
      setAud(await api.get(`/api/admin/surveys/${surveyId}/email/audience`));
      setConfirm(true);
    } catch (e) { toast(e.message, 'error'); } finally { setLoading(false); }
  }

  async function start(resume) {
    setConfirm(false);
    let id = resume && localStorage.getItem(key);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(key, id); }
    setUnfinished(true);
    stop.current = false;
    const tot = { sent: 0, no_email: 0, duplicate: 0, failed: 0, remaining: null, error: null, active: true };
    setRun({ ...tot });
    try {
      for (;;) {
        const r = await api.post(`/api/admin/surveys/${surveyId}/email/send-all`, { runId: id });
        for (const k of ['sent', 'no_email', 'duplicate', 'failed']) tot[k] += r[k];
        tot.remaining = r.remaining;
        tot.error = r.error;
        setRun({ ...tot });
        if (r.error || r.remaining === 0 || stop.current) break;
      }
    } catch (e) {
      tot.error = e.message;
    }
    tot.active = false;
    setRun({ ...tot });
    if (!tot.error && tot.remaining === 0) {
      localStorage.removeItem(key);
      setUnfinished(false);
      toast(`تم الإرسال إلى ${tot.sent} شخص`);
    }
  }

  const done = run ? run.sent + run.no_email + run.duplicate + run.failed : 0;
  const pct = run && run.remaining != null ? Math.round((done / Math.max(1, done + run.remaining)) * 100) : 0;

  return (
    <section className="card space-y-4 p-6">
      <h2 className="flex items-center gap-2 font-bold text-slate-900"><Users size={18} className="text-brand-500" /> إرسال الرسالة لجميع المسجلين</h2>
      <p className="text-xs leading-6 text-slate-500">
        يرسل الرسالة المحفوظة الحالية لكل من عبّى الاستبيان (قبل وبعد)، بإجاباته هو. كل إيميل تصله مرة وحدة حتى لو سجّل أكثر من مرة.
        ما يحتاج تشغيل الإرسال التلقائي فوق.
      </p>

      {run && (
        <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
          <div className="h-2 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${run.active && run.remaining == null ? 3 : pct}%` }} />
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-600">
            <span>انرسلت: <b className="text-emerald-700">{run.sent}</b></span>
            {run.duplicate > 0 && <span>مكرر (ما تكرر الإرسال): <b>{run.duplicate}</b></span>}
            {run.no_email > 0 && <span>بدون بريد صحيح: <b>{run.no_email}</b></span>}
            {run.failed > 0 && <span>فشل: <b className="text-red-600">{run.failed}</b></span>}
            {run.remaining != null && <span>باقي: <b>{run.remaining}</b></span>}
          </div>
          {run.error && <p className="flex items-start gap-2 text-xs text-red-600"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> توقف الإرسال: {run.error}</p>}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {run?.active ? (
          <button className="btn-secondary" onClick={() => { stop.current = true; }}><Spinner /> جاري الإرسال… إيقاف</button>
        ) : (
          <>
            {unfinished && <button className="btn-primary" onClick={() => start(true)}><Send size={16} /> كمّل الإرسال اللي وقف</button>}
            <button className={unfinished ? 'btn-secondary' : 'btn-primary'} disabled={loading} onClick={open}>
              {loading ? <Spinner /> : <Users size={16} />} إرسال لجميع المسجلين
            </button>
          </>
        )}
      </div>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="تأكيد الإرسال لجميع المسجلين">
        {aud && (
          <div className="space-y-3 text-sm leading-7 text-slate-700">
            {!aud.mailConfigured && <p className="rounded-lg bg-red-50 p-3 text-red-700">إعدادات البريد غير مكتملة على الخادم، ما راح يمديه يرسل.</p>}
            <p>بتنرسل الرسالة الحالية (المحفوظة) إلى <b className="text-lg text-brand-600">{aud.recipients}</b> شخص، من أصل {aud.responses} إجابة.</p>
            <p className="text-xs text-slate-500">تأكد إنك راجعت النص وجرّبت «إرسال معاينة». ما تقدر تسترجع الرسائل بعد ما تنرسل.</p>
          </div>
        )}
        <div className="mt-5 flex gap-2">
          <button className="btn-primary flex-1" disabled={!aud?.recipients || !aud?.mailConfigured} onClick={() => start(false)}>
            نعم، أرسل لـ {aud?.recipients ?? 0} شخص
          </button>
          <button className="btn-secondary flex-1" onClick={() => setConfirm(false)}>إلغاء</button>
        </div>
      </Modal>
    </section>
  );
}

// أزرار المنشن: الضغط يحط {{اسم السؤال}} في مكان المؤشر
function Mentions({ names, onPick, hint }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500"><AtSign size={13} /> {hint}</span>
      {names.map((n, k) => (
        <button key={n + k} type="button" title={`{{${n}}}`} onMouseDown={(ev) => ev.preventDefault()} onClick={() => onPick(n)}
          className="max-w-[200px] truncate rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700 transition hover:bg-brand-600 hover:text-white">
          @{n}
        </button>
      ))}
    </div>
  );
}

export default function EmailTab({ surveyId, draft, setDraft, flush }) {
  const toast = useToast();
  const e = draft.email || {};
  const set = (patch) => setDraft((d) => ({ ...d, email: { ...d.email, ...patch } }));
  const editor = useRef(null);
  const subjectRef = useRef(null);
  const [confirmOn, setConfirmOn] = useState(false);

  const all = draft.schema.sections.flatMap((s) => s.items || []);
  const questions = all.filter((i) => !INPUTS_SKIP.includes(i.type) && stripTags(i.title));
  const recipientChoices = all.filter((i) => ['email', 'short'].includes(i.type));
  const recipient = recipientChoices.find((i) => i.id === e.emailItem) || all.find((i) => i.type === 'email')
    || all.find((i) => i.type === 'short' && /بريد|ايميل|إيميل|e-?mail/i.test(stripTags(i.title)));
  const mentionNames = ['الاستبيان', 'البرنامج', ...questions.map((q) => stripTags(q.title))];

  // إدراج منشن في مكان المؤشر
  function insertSubject(name) {
    const token = `{{${name}}}`;
    if (subjectRef.current) {
      const el = subjectRef.current;
      const a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
      const v = (e.subject || '').slice(0, a) + token + (e.subject || '').slice(b);
      set({ subject: v.slice(0, 200) });
      requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + token.length, a + token.length); });
    }
  }
  const insertBody = (name) => editor.current?.chain().focus().insertContent(`{{${name}}}`).run();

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
      const real = r.sent.filter((x) => x.real).map((x) => x.to), fake = r.sent.filter((x) => !x.real).map((x) => x.to);
      if (real.length) toast(`انرسلت بإجاباته الحقيقية (سبق وعبّى): ${real.join('، ')}`);
      if (fake.length) toast(`انرسلت بإجابات وهمية (ما عبّى الاستبيان): ${fake.join('، ')}`);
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
          <div>
            <span className="label">عنوان الرسالة</span>
            <input ref={subjectRef} className="input" maxLength={200} value={e.subject || ''}
              onChange={(ev) => set({ subject: ev.target.value })} />
            <div className="mt-2"><Mentions names={mentionNames} onPick={insertSubject} hint="منشن في العنوان:" /></div>
          </div>
          <div>
            <span className="label">نص الرسالة</span>
            <RichText value={e.body} onChange={(body) => set({ body })} onEditor={(ed) => { editor.current = ed; }} placeholder="اكتب نص الرسالة…"
              extra={<Mentions names={mentionNames} onPick={insertBody} hint="منشن:" />} />
            <p className="mt-1.5 text-[11px] text-slate-400">حط المؤشر في المكان اللي تبيه واضغط المنشن. يتبدّل في الرسالة بإجابة الشخص (مثلاً اسمه).</p>
          </div>
        </Section>

        {/* إرسال معاينة */}
        <Section icon={Send} title="إرسال معاينة لإيميلاتك">
          <p className="text-xs leading-6 text-slate-500">
            تنرسل فقط للإيميلات اللي تكتبها هنا (حتى ٥، افصل بينها بفاصلة)، وعنوانها يبدأ بـ«[معاينة]». إذا الإيميل سبق وعبّى الاستبيان تجيه بإجاباته الحقيقية (مثل اسمه)، وإذا ما عبّى تجيه بإجابات وهمية. ما تروح لأي مشارك، وتشتغل حتى لو الإرسال مقفل.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input className="input flex-1" dir="ltr" value={to} placeholder="name@example.com, other@example.com"
              onChange={(ev) => setTo(ev.target.value)} />
            <button className="btn-primary shrink-0" disabled={sending || !to.trim()} onClick={sendPreview}>
              {sending ? <Spinner /> : <Send size={16} />} إرسال معاينة
            </button>
          </div>
        </Section>

        <SendAll surveyId={surveyId} flush={flush} />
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
