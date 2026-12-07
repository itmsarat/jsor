import { Link, useParams, useNavigate } from 'react-router-dom';
import { ArrowRight, Pencil, Archive, ArchiveRestore, FileText } from 'lucide-react';
import { api } from '../api.js';
import { useLoad, PageLoading, ErrorBox, EmptyState, useToast } from '../ui.jsx';
import ProgramBanner from './ProgramBadge.jsx';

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

      <EmptyState icon={FileText} title="استبيانات البرنامج"
        text="منشئ الاستبيانات هو الدفعة الجاية من التطوير. بعدها تقدر تضيف استبيانات لهذا البرنامج بهويته." />
    </div>
  );
}
