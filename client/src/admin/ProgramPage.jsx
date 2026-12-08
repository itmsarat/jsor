import { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowRight, Pencil, Archive, ArchiveRestore, FileText, Plus, LinkHorizontal } from 'lucide-react';
import { api } from '../api.js';
import { useLoad, PageLoading, ErrorBox, EmptyState, Spinner, useToast } from '../ui.jsx';
import ProgramBanner from './ProgramBadge.jsx';
import { STATUS } from './builder/status.js';

export default function ProgramPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const program = useLoad(() => api.get(`/api/admin/programs/${id}`), [id]);

  if (program.loading) return <PageLoading />;
  if (program.error) return <ErrorBox error={program.error} onRetry={program.reload} />;
  const p = program.data;

  async function toggleArchive() {
    const archived = !p.archived;
    if (archived && !confirm(`أرشفة برنامج «${p.name}»؟ يختفي من القائمة الرئيسية، وتقدر ترجّعه متى ما تبي.`)) return;
    try {
      await api.post(`/api/admin/programs/${id}/archive`, { archived });
      toast(archived ? 'تمت الأرشفة' : 'تمت الاستعادة');
      if (archived) nav('/'); else program.reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="card overflow-hidden">
        <ProgramBanner program={p} height="h-36">
          <Link to="/" className="absolute right-3 top-3 rounded-xl bg-white/90 p-2 text-slate-600 shadow hover:bg-white">
            <ArrowRight size={18} />
          </Link>
        </ProgramBanner>
        <div className="flex flex-wrap items-start justify-between gap-4 p-6">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold text-slate-900">
              {p.name} {p.archived && <span className="mr-2 rounded-lg bg-slate-100 px-2 py-0.5 align-middle text-xs text-slate-500">مؤرشف</span>}
            </h1>
            {p.description && <p className="mt-1 max-w-2xl whitespace-pre-line text-sm text-slate-500">{p.description}</p>}
            <div className="mt-3 flex gap-4 text-sm font-semibold text-slate-500">
              <span>{p.survey_count} استبيان</span>
              <span>{p.response_count} إجابة</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Link to={`/programs/${id}/edit`} className="btn-secondary"><Pencil size={16} /> تعديل الهوية</Link>
            <button className="btn-ghost" onClick={toggleArchive}>
              {p.archived ? <><ArchiveRestore size={16} /> استعادة</> : <><Archive size={16} /> أرشفة</>}
            </button>
          </div>
        </div>
      </div>

      <SurveyList programId={id} />
    </div>
  );
}

const fmtDate = (d) => new Date(d).toLocaleDateString('ar-SA', { dateStyle: 'medium' });

function SurveyList({ programId }) {
  const nav = useNavigate();
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const surveys = useLoad(() => api.get(`/api/admin/programs/${programId}/surveys`), [programId]);

  async function create() {
    setCreating(true);
    try {
      const s = await api.post(`/api/admin/programs/${programId}/surveys`, {});
      nav(`/surveys/${s.id}`);
    } catch (e) {
      toast(e.message, 'error');
      setCreating(false);
    }
  }

  const copyLink = (e, slug) => {
    e.preventDefault();
    navigator.clipboard.writeText(`${window.location.origin}/f/${slug}`).then(() => toast('تم نسخ الرابط'));
  };

  const newBtn = (
    <button className="btn-primary" onClick={create} disabled={creating}>{creating ? <Spinner /> : <Plus size={18} />} استبيان جديد</button>
  );

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-bold text-slate-900">الاستبيانات</h2>
        {surveys.data?.length > 0 && newBtn}
      </div>
      {surveys.loading ? <PageLoading /> : surveys.error ? <ErrorBox error={surveys.error} onRetry={surveys.reload} /> :
        surveys.data.length === 0 ? (
          <EmptyState icon={FileText} title="ما فيه استبيانات للحين"
            text="أنشئ أول استبيان لهذا البرنامج، ويطلع تلقائياً بشعاره وألوانه." action={newBtn} />
        ) : (
          <div className="card divide-y divide-slate-100">
            {surveys.data.map((s) => {
              const st = STATUS[s.status] || STATUS.draft;
              return (
                <Link key={s.id} to={`/surveys/${s.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 transition hover:bg-slate-50 sm:px-5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500"><FileText size={19} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-bold text-slate-900">{s.title}</span>
                      <span className={`chip ${st.cls}`}>{st.label}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      آخر تعديل {fmtDate(s.updated_at)}
                      {s.last_response_at && ` • آخر إجابة ${fmtDate(s.last_response_at)}`}
                    </div>
                  </div>
                  <button type="button" title="عرض الإجابات" onClick={(e) => { e.preventDefault(); nav(`/surveys/${s.id}?tab=responses`); }}
                    className="rounded-xl px-3 py-1 text-center transition hover:bg-brand-50">
                    <div className="text-lg font-extrabold text-slate-900">{s.response_count}</div>
                    <div className="text-[11px] text-brand-600">إجابة ←</div>
                  </button>
                  {s.published_version > 0 && (
                    <button className="btn-ghost !px-2.5 !py-1.5 text-xs" onClick={(e) => copyLink(e, s.slug)} title="نسخ الرابط">
                      <LinkHorizontal size={15} /> نسخ الرابط
                    </button>
                  )}
                </Link>
              );
            })}
          </div>
        )}
    </div>
  );
}
