// صفحة منشئ الاستبيان: الأسئلة، التصميم، الإعدادات، المشاركة + حفظ تلقائي ونشر ومعاينة
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, Eye, Send, Check, CloudOff, Loader2, ListChecks, Palette, Settings2, Share2, MessageSquareText, MoreVertical,
  CirclePause, CirclePlay, Copy, Trash2, Smartphone, Monitor, X, PanelLeftClose, PanelLeftOpen, AlertTriangle, Mail,
} from 'lucide-react';
import { api } from '../../api.js';
import { PageLoading, ErrorBox, Modal, Spinner, useToast } from '../../ui.jsx';
import { resolveTheme } from '../../theme.js';
import FormRenderer from '../../form/FormRenderer.jsx';
import QuestionsTab from './QuestionsTab.jsx';
import DesignTab from './DesignTab.jsx';
import SettingsTab from './SettingsTab.jsx';
import ShareTab from './ShareTab.jsx';
import EmailTab from './EmailTab.jsx';
import ResponsesTab from '../responses/ResponsesTab.jsx';

// تبويبات بعرض كامل بدون المعاينة الجانبية
const WIDE = ['share', 'responses', 'email'];

const TABS = [
  { id: 'questions', label: 'الأسئلة', icon: ListChecks },
  { id: 'design', label: 'التصميم', icon: Palette },
  { id: 'settings', label: 'الإعدادات', icon: Settings2 },
  { id: 'email', label: 'رسالة البريد', icon: Mail },
  { id: 'share', label: 'المشاركة', icon: Share2 },
  { id: 'responses', label: 'الإجابات', icon: MessageSquareText },
];

import { STATUS } from './status.js';

// نموذج الاستبيان بالشكل اللي يفهمه FormRenderer
const toForm = (survey, draft) => ({
  title: draft.title || 'عنوان الاستبيان',
  program: survey.program,
  theme: resolveTheme(survey.program.theme, draft.theme),
  schema: draft.schema,
  settings: draft.settings,
  closed: null,
});

function Preview({ form, device = 'mobile' }) {
  return (
    <div className={`mx-auto overflow-hidden bg-white shadow-xl ${device === 'mobile' ? 'w-[375px] max-w-full rounded-[2rem] border-[10px] border-slate-800' : 'w-full rounded-xl border border-slate-200'}`}>
      <div data-scroll className={`overflow-y-auto ${device === 'mobile' ? 'h-[680px] max-h-[75vh]' : 'h-[78vh]'}`}>
        <FormRenderer form={form} mode="preview" compact={device === 'mobile'}
          onSubmit={async () => { await new Promise((r) => setTimeout(r, 400)); return { number: 1 }; }} />
      </div>
    </div>
  );
}

export default function SurveyBuilder() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'questions';

  const [survey, setSurvey] = useState(null);
  const [draft, setDraftState] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [save, setSave] = useState('saved'); // saved | pending | saving | error
  const [publishing, setPublishing] = useState(false);
  const [problems, setProblems] = useState(null);
  const [preview, setPreview] = useState(null); // null | 'mobile' | 'desktop'
  const [sidePreview, setSidePreview] = useState(() => localStorage.getItem('builder_side_preview') !== '0');
  const [menu, setMenu] = useState(false);

  const latest = useRef(null);
  const timer = useRef(null);
  const chain = useRef(Promise.resolve());

  const load = useCallback(() => {
    setLoadError(null);
    api.get(`/api/admin/surveys/${id}`)
      .then((s) => {
        setSurvey(s);
        const d = { title: s.title, schema: s.schema, theme: s.theme || {}, settings: s.settings || {}, email: s.email };
        latest.current = d;
        setDraftState(d);
      })
      .catch(setLoadError);
  }, [id]);
  useEffect(load, [load]);

  // ---------- الحفظ التلقائي ----------
  const doSave = useCallback(() => {
    clearTimeout(timer.current);
    const snapshot = latest.current;
    chain.current = chain.current.then(async () => {
      setSave('saving');
      try {
        const s = await api.put(`/api/admin/surveys/${id}`, snapshot);
        setSurvey(s);
        setSave(latest.current === snapshot ? 'saved' : 'pending');
      } catch (e) {
        setSave('error');
        toast(e.message, 'error');
        throw e;
      }
    }).catch(() => {});
    return chain.current;
  }, [id, toast]);

  const setDraft = useCallback((fn) => {
    setDraftState((d) => {
      const next = typeof fn === 'function' ? fn(d) : fn;
      latest.current = next;
      return next;
    });
    setSave('pending');
    clearTimeout(timer.current);
    timer.current = setTimeout(doSave, 900);
  }, [doSave]);

  useEffect(() => () => clearTimeout(timer.current), []);

  // تنبيه لو حاول يطلع قبل الحفظ
  useEffect(() => {
    if (save === 'saved') return;
    const h = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [save]);

  if (loadError) return <ErrorBox error={loadError} onRetry={load} />;
  if (!survey || !draft) return <PageLoading />;

  const form = toForm(survey, draft);
  const dirtyPublish = !survey.published_version || survey.has_unpublished || save !== 'saved';

  async function publish() {
    setPublishing(true);
    try {
      if (save !== 'saved') await doSave();
      const s = await api.post(`/api/admin/surveys/${id}/publish`);
      setSurvey(s);
      toast(survey.published_version ? 'تم نشر التعديلات' : 'تم النشر! الرابط جاهز للمشاركة');
      if (!survey.published_version) setParams({ tab: 'share' });
    } catch (e) {
      if (e.status === 400) setProblems(e.data?.problems || [e.message]);
      else toast(e.message, 'error');
    } finally {
      setPublishing(false);
    }
  }

  async function action(fn) {
    setMenu(false);
    try { await fn(); } catch (e) { toast(e.message, 'error'); }
  }

  const st = STATUS[survey.status] || STATUS.draft;

  return (
    <div className="space-y-5">
      {/* الشريط العلوي */}
      <div className="flex flex-wrap items-center gap-3">
        <Link to={`/programs/${survey.program_id}`} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100" title={survey.program.name}>
          <ArrowRight size={20} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-slate-400">{survey.program.name}</div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-xl font-extrabold text-slate-900">{draft.title || 'بدون عنوان'}</h1>
            <span className={`chip ${st.cls}`}>{st.label}</span>
            {survey.published_version > 0 && survey.has_unpublished && <span className="chip bg-blue-50 text-blue-700">تعديلات غير منشورة</span>}
          </div>
        </div>

        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
          {save === 'saving' || save === 'pending' ? <><Loader2 size={14} className="animate-spin" /> يحفظ…</> :
            save === 'error' ? <button onClick={doSave} className="flex items-center gap-1 text-red-600"><CloudOff size={14} /> لم يُحفظ، إعادة المحاولة</button> :
              <><Check size={14} /> محفوظ</>}
        </span>

        <button className="btn-secondary !px-3" onClick={() => setPreview('mobile')} title="معاينة"><Eye size={17} /> <span className="hidden sm:inline">معاينة</span></button>
        <button className="btn-primary" disabled={publishing || !dirtyPublish} onClick={publish}>
          {publishing ? <Spinner /> : <Send size={17} />}
          {!survey.published_version ? 'نشر' : dirtyPublish ? 'نشر التعديلات' : 'منشور'}
        </button>

        <div className="relative">
          <button className="btn-ghost !px-2" onClick={() => setMenu((m) => !m)} aria-label="المزيد"><MoreVertical size={18} /></button>
          {menu && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setMenu(false)} />
              <div className="absolute left-0 top-full z-40 mt-1 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                {survey.published_version > 0 && (
                  <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-slate-50"
                    onClick={() => action(async () => {
                      const closed = survey.status !== 'closed';
                      setSurvey(await api.post(`/api/admin/surveys/${id}/status`, { status: closed ? 'closed' : 'published' }));
                      toast(closed ? 'تم إيقاف الاستقبال' : 'تم استئناف الاستقبال');
                    })}>
                    {survey.status === 'closed' ? <><CirclePlay size={16} /> استئناف الاستقبال</> : <><CirclePause size={16} /> إيقاف الاستقبال</>}
                  </button>
                )}
                <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-slate-50"
                  onClick={() => action(async () => {
                    await doSave();
                    const copy = await api.post(`/api/admin/surveys/${id}/duplicate`);
                    toast('تم إنشاء نسخة');
                    nav(`/surveys/${copy.id}`);
                  })}>
                  <Copy size={16} /> تكرار الاستبيان
                </button>
                <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                  onClick={() => action(async () => {
                    const n = survey.response_count;
                    if (!confirm(`حذف «${draft.title}» نهائياً${n ? ` مع ${n} إجابة` : ''}؟ ما تقدر تتراجع.`)) return;
                    clearTimeout(timer.current);
                    await api.del(`/api/admin/surveys/${id}`);
                    setSave('saved');
                    toast('تم الحذف');
                    nav(`/programs/${survey.program_id}`);
                  })}>
                  <Trash2 size={16} /> حذف الاستبيان
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* التبويبات */}
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
        {TABS.map(({ id: t, label, icon: Icon }) => (
          <button key={t} onClick={() => setParams(t === 'questions' ? {} : { tab: t })}
            className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition
              ${tab === t ? 'bg-white text-slate-900 shadow' : 'text-slate-500 hover:text-slate-700'}`}>
            <Icon size={16} /> {label}
            {t === 'email' && <span className={`h-2 w-2 rounded-full ${draft.email?.enabled ? 'bg-emerald-500' : 'bg-slate-300'}`} title={draft.email?.enabled ? 'الإرسال مفعّل' : 'الإرسال مقفل'} />}
            {t === 'responses' && survey.response_count > 0 && <span className="chip bg-brand-600 text-white">{survey.response_count}</span>}
          </button>
        ))}
      </div>

      {/* المحتوى + المعاينة الجانبية */}
      <div className={`grid gap-6 ${sidePreview && !WIDE.includes(tab) ? 'xl:grid-cols-[1fr_395px]' : ''}`}>
        <div className="min-w-0">
          {tab === 'questions' && (
            <QuestionsTab draft={draft} setDraft={setDraft} title={draft.title}
              setTitle={(title) => setDraft((d) => ({ ...d, title }))} />
          )}
          {tab === 'design' && <DesignTab draft={draft} setDraft={setDraft} program={survey.program} />}
          {tab === 'settings' && <SettingsTab draft={draft} setDraft={setDraft} />}
          {tab === 'email' && <EmailTab surveyId={id} draft={draft} setDraft={setDraft} flush={doSave} />}
          {tab === 'share' && <ShareTab survey={survey} onSurvey={setSurvey} primary={form.theme.primary} />}
          {tab === 'responses' && <ResponsesTab survey={survey} title={draft.title} onCountChange={(n) => setSurvey((s) => ({ ...s, response_count: n }))} />}
        </div>
        {!WIDE.includes(tab) && (
          <aside className="hidden xl:block">
            <div className="sticky top-6">
              <div className="mb-2 flex items-center justify-between text-sm font-bold text-slate-500">
                {sidePreview && <span className="flex items-center gap-2"><Smartphone size={16} /> معاينة حية</span>}
                <button className="btn-ghost !p-1.5" title={sidePreview ? 'إخفاء المعاينة' : 'إظهار المعاينة'}
                  onClick={() => { localStorage.setItem('builder_side_preview', sidePreview ? '0' : '1'); setSidePreview(!sidePreview); }}>
                  {sidePreview ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
                </button>
              </div>
              {sidePreview && <Preview form={form} device="mobile" />}
            </div>
          </aside>
        )}
      </div>

      {/* معاينة بملء الشاشة */}
      {preview && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/80 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-3 bg-white px-4 py-2.5 shadow">
            <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
              {[['mobile', 'جوال', Smartphone], ['desktop', 'كمبيوتر', Monitor]].map(([d, l, I]) => (
                <button key={d} onClick={() => setPreview(d)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold ${preview === d ? 'bg-white shadow' : 'text-slate-500'}`}>
                  <I size={16} /> {l}
                </button>
              ))}
            </div>
            <span className="hidden text-sm text-slate-500 sm:block">معاينة: الإرسال هنا تجريبي وما يُحفظ</span>
            <button className="btn-ghost !p-2" onClick={() => setPreview(null)}><X size={20} /></button>
          </div>
          <div className="flex-1 overflow-auto p-4 sm:p-6">
            <Preview form={form} device={preview} />
          </div>
        </div>
      )}

      <Modal open={Boolean(problems)} onClose={() => setProblems(null)} title="قبل النشر، صحّح التالي:">
        <ul className="space-y-2">
          {(problems || []).map((p) => (
            <li key={p} className="flex items-start gap-2 text-sm text-slate-700"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-500" /> {p}</li>
          ))}
        </ul>
        <button className="btn-primary mt-5 w-full" onClick={() => { setProblems(null); setParams({}); }}>تمام</button>
      </Modal>
    </div>
  );
}
