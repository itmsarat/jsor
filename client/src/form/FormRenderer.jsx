// يعرض الاستبيان كامل: الترويسة، الأقسام، التنقل، التحقق، شاشة الشكر.
// نفس المكوّن يُستخدم في الصفحة العامة وفي معاينة المنشئ، فالشكل واحد دائماً.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Lock, Loader2 } from 'lucide-react';
import { isInput, nextSectionId, sectionPath, validateSection } from '@shared/survey.js';
import { resolveTheme, headerStyle, cssVars } from '../theme.js';
import Html from './Html.jsx';
import { AnswerField, DisplayItem } from './Fields.jsx';

function Header({ form, theme, compact }) {
  return (
    <div className={`relative px-6 text-center text-white ${compact ? 'pb-7 pt-8' : 'pb-10 pt-12 sm:pb-12 sm:pt-14'}`}
      style={headerStyle(theme, form.program?.cover_url)}>
      {form.program?.logo_url && (
        <div className={`mx-auto mb-3 flex items-center justify-center rounded-2xl bg-white p-2 shadow-lg ${compact ? 'h-16 w-16' : 'h-20 w-20'}`}>
          <img src={form.program.logo_url} alt={form.program.name} className="max-h-full max-w-full object-contain" />
        </div>
      )}
      {form.program?.name && <div className="text-sm font-bold opacity-90">{form.program.name}</div>}
      <h1 className={`mx-auto mt-1 max-w-2xl font-extrabold leading-snug ${compact ? 'text-xl' : 'text-2xl sm:text-3xl'}`}>{form.title}</h1>
    </div>
  );
}

function ItemCard({ item, value, onChange, error }) {
  if (!isInput(item.type)) {
    return <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-6"><DisplayItem item={item} /></div>;
  }
  const fid = `q-${item.id}`;
  return (
    <div id={`item-${item.id}`}
      className={`rounded-2xl bg-white p-5 shadow-sm transition sm:p-6 ${error ? 'ring-2 ring-red-400' : ''}`}>
      {item.type !== 'consent' || item.title ? (
        <label htmlFor={fid} className="block text-[16px] font-bold leading-relaxed">
          {item.title}
          {item.required && <span className="mr-1 text-red-500" aria-label="مطلوب">*</span>}
        </label>
      ) : null}
      <Html html={item.description} className="mt-1 text-sm text-slate-500" />
      {item.image && <img src={item.image} alt="" className="mt-3 max-h-72 rounded-xl object-contain" />}
      <div className="mt-4">
        <AnswerField id={fid} item={item} value={value} onChange={onChange} />
      </div>
      {error && <p className="mt-2 text-sm font-semibold text-red-600" role="alert">{error}</p>}
    </div>
  );
}

function Notice({ icon: Icon, title, html, children }) {
  return (
    <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[color:var(--p-soft2)] text-[color:var(--p)]">
        <Icon size={32} />
      </div>
      <h2 className="text-xl font-extrabold">{title}</h2>
      {html ? <Html html={html} className="mt-3 text-[15px] text-slate-600" /> : null}
      {children}
    </div>
  );
}

/**
 * form: { title, program, theme, schema, settings, closed }
 * mode: 'live' | 'preview'
 * onSubmit(answers) => Promise<{ number }>  (يرمي خطأ فيه errors لو الخادم رفض)
 */
export default function FormRenderer({ form, mode = 'live', onSubmit, compact = false }) {
  const theme = useMemo(() => resolveTheme(form.theme), [form.theme]);
  const schema = form.schema || { sections: [] };
  const sections = schema.sections || [];
  const st = form.settings || {};

  const [answers, setAnswers] = useState({});
  const [idx, setIdx] = useState(0);
  const [history, setHistory] = useState([]);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [done, setDone] = useState(null);
  const startedAt = useRef(Date.now());
  const topRef = useRef(null);

  // لو تغيّرت الأقسام في المعاينة وصار الرقم خارج النطاق
  useEffect(() => { if (idx >= sections.length) { setIdx(0); setHistory([]); } }, [sections.length, idx]);

  const section = sections[idx];
  const next = section ? nextSectionId(schema, idx, answers) : 'submit';
  const isLast = next === 'submit';
  const path = sectionPath(schema, answers);
  const total = Math.max(path.length, history.length + 1);
  const progress = Math.round(((history.length + (done ? 1 : 0)) / total) * 100);

  const honeypot = useRef(null);

  const scrollTop = () => {
    const el = topRef.current;
    if (!el) return;
    if (compact) el.closest('[data-scroll]')?.scrollTo({ top: 0, behavior: 'smooth' });
    else window.scrollTo({ top: Math.max(0, el.offsetTop - 8), behavior: 'smooth' });
  };

  const scrollToItem = (id) => {
    setTimeout(() => document.getElementById(`item-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  };

  const setAnswer = (id, v) => {
    setAnswers((a) => ({ ...a, [id]: v }));
    if (errors[id]) setErrors((e) => { const x = { ...e }; delete x[id]; return x; });
  };

  async function goNext(e) {
    e?.preventDefault();
    setSubmitError('');
    const errs = validateSection(section, answers);
    if (Object.keys(errs).length) {
      setErrors(errs);
      scrollToItem(Object.keys(errs)[0]);
      return;
    }
    if (!isLast) {
      setHistory((h) => [...h, idx]);
      setIdx(sections.findIndex((s) => s.id === next));
      setErrors({});
      scrollTop();
      return;
    }
    // الإرسال: نرسل فقط إجابات الأقسام اللي مر عليها
    const visited = new Set([...history, idx].flatMap((i) => (sections[i].items || []).map((it) => it.id)));
    const payload = Object.fromEntries(Object.entries(answers).filter(([k]) => visited.has(k)));
    setBusy(true);
    try {
      const r = await onSubmit(payload, { startedAt: startedAt.current, website: honeypot.current?.value || '' });
      setDone(r || {});
      scrollTop();
      if (mode === 'live' && st.redirectUrl) setTimeout(() => { window.location.href = st.redirectUrl; }, 2500);
    } catch (err) {
      if (err.errors && Object.keys(err.errors).length) {
        setErrors(err.errors);
        const first = Object.keys(err.errors)[0];
        const si = sections.findIndex((s) => (s.items || []).some((i) => i.id === first));
        if (si >= 0 && si !== idx) setIdx(si);
        scrollToItem(first);
      }
      setSubmitError(err.message || 'تعذر الإرسال، حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  }

  function goBack() {
    const h = [...history];
    const prev = h.pop();
    setHistory(h);
    setIdx(prev ?? 0);
    setErrors({});
    scrollTop();
  }

  function restart() {
    setAnswers({}); setIdx(0); setHistory([]); setErrors({}); setDone(null);
    startedAt.current = Date.now();
  }

  let body;
  if (form.closed) {
    body = form.closed === 'not_yet' ? (
      <Notice icon={Clock} title="الاستبيان لم يفتح بعد"
        html={st.openAt ? `<p>يفتح الاستقبال في ${new Date(st.openAt).toLocaleString('ar-SA', { dateStyle: 'full', timeStyle: 'short' })}</p>` : ''} />
    ) : (
      <Notice icon={Lock} title={form.closed === 'full' ? 'اكتمل العدد المطلوب' : 'الاستبيان مغلق'}
        html={st.closedMessage ? `<p>${st.closedMessage.replace(/[<>&]/g, '')}</p>` : '<p>هذا الاستبيان لا يستقبل إجابات حالياً. شكراً لاهتمامك.</p>'} />
    );
  } else if (done) {
    body = (
      <Notice icon={CheckCircle2} title="تم استلام إجابتك"
        html={st.confirmMessage || '<p>شكراً لك على وقتك ومشاركتك.</p>'}>
        {st.showNumber !== false && done.number ? (
          <div className="mx-auto mt-5 w-fit rounded-xl bg-slate-50 px-5 py-2 text-sm text-slate-500">
            رقم إجابتك: <b className="text-slate-800">#{done.number}</b>
          </div>
        ) : null}
        {mode === 'live' && st.redirectUrl && <p className="mt-4 text-xs text-slate-400">جاري تحويلك…</p>}
        {mode === 'preview' && (
          <button type="button" onClick={restart} className="mt-6 text-sm font-bold text-[color:var(--p)] hover:underline">
            إعادة المعاينة من البداية
          </button>
        )}
      </Notice>
    );
  } else if (!section) {
    body = <Notice icon={Lock} title="الاستبيان فارغ" html="<p>ما فيه أسئلة للعرض.</p>" />;
  } else {
    const showSectionHead = sections.length > 1 && (section.title || section.description);
    body = (
      <form onSubmit={goNext} noValidate className="space-y-4">
        {idx === 0 && history.length === 0 && schema.description && (
          <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-6" style={{ borderTop: `4px solid ${theme.primary}` }}>
            <Html html={schema.description} className="text-[15px] text-slate-600" />
          </div>
        )}
        {showSectionHead && (
          <div className="rounded-2xl p-5 text-white shadow-sm sm:p-6" style={{ background: theme.primary }}>
            {section.title && <h2 className="text-lg font-extrabold">{section.title}</h2>}
            <Html html={section.description} className="rich-invert mt-1 text-[15px] opacity-90" />
          </div>
        )}
        {(section.items || []).map((item) => (
          <ItemCard key={item.id} item={item} value={answers[item.id]} onChange={(v) => setAnswer(item.id, v)}
            error={errors[item.id]} />
        ))}

        {/* حقل مخفي لاصطياد البرامج الآلية */}
        <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"
          className="absolute -left-[9999px] h-0 w-0 opacity-0" />

        {submitError && (
          <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{submitError}</div>
        )}
        <div className="flex items-center gap-3 pt-2">
          {history.length > 0 && (
            <button type="button" onClick={goBack}
              className="flex items-center gap-1.5 rounded-xl bg-white px-5 py-3 text-[15px] font-bold text-slate-600 shadow-sm hover:bg-slate-50">
              <ArrowRight size={18} /> السابق
            </button>
          )}
          <button type="submit" disabled={busy}
            className="flex min-w-[140px] items-center justify-center gap-2 rounded-xl px-7 py-3 text-[15px] font-bold text-white shadow-sm transition hover:opacity-90 disabled:opacity-60"
            style={{ background: theme.primary }}>
            {busy && <Loader2 size={18} className="animate-spin" />}
            {isLast ? (st.submitLabel || 'إرسال') : 'التالي'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div dir="rtl" style={{ ...cssVars(theme), background: theme.background, color: theme.text, fontFamily: `'${theme.font}', 'Cairo', sans-serif` }}
      className={compact ? 'min-h-full' : 'min-h-screen'}>
      <Header form={form} theme={theme} compact={compact} />
      {st.showProgress !== false && sections.length > 1 && !form.closed && (
        <div className="h-1.5 w-full bg-black/5">
          <div className="h-full transition-all duration-500" style={{ width: `${Math.max(4, progress)}%`, background: theme.secondary }} />
        </div>
      )}
      <div ref={topRef} className={`mx-auto max-w-2xl px-3 sm:px-4 ${compact ? 'py-4' : 'py-6 sm:py-8'}`}>
        {body}
        {!compact && (
          <p className="mt-8 text-center text-xs text-slate-400">
            لا تشارك كلمات المرور أو بيانات حساسة عبر الاستبيانات • جمعية مسارات الشبابية
          </p>
        )}
      </div>
    </div>
  );
}
