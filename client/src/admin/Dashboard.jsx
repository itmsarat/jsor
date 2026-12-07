import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, FolderKanban, FileText, Send, MessageSquareText, Archive } from 'lucide-react';
import { api } from '../api.js';
import { useLoad, PageLoading, EmptyState, ErrorBox } from '../ui.jsx';
import ProgramBanner from './ProgramBadge.jsx';

function Stat({ icon: Icon, label, value, hint }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-500">{label}</span>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-500"><Icon size={18} /></span>
      </div>
      <div className="mt-2 text-3xl font-extrabold text-slate-900">{value ?? '—'}</div>
      {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

export default function Dashboard() {
  const [archived, setArchived] = useState(false);
  const overview = useLoad(() => api.get('/api/admin/overview'), []);
  const programs = useLoad(() => api.get('/api/admin/programs' + (archived ? '?archived=1' : '')), [archived]);
  const o = overview.data || {};

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">البرامج والاستبيانات</h1>
          <p className="mt-1 text-sm text-slate-500">أنشئ برنامج بهويته، وبعدها أضف له الاستبيانات.</p>
        </div>
        <Link to="/programs/new" className="btn-primary"><Plus size={18} /> برنامج جديد</Link>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={FolderKanban} label="البرامج" value={o.programs} />
        <Stat icon={FileText} label="الاستبيانات" value={o.surveys} />
        <Stat icon={Send} label="المنشورة" value={o.published} />
        <Stat icon={MessageSquareText} label="الإجابات" value={o.responses}
          hint={o.responses_week != null ? `${o.responses_week} خلال آخر 7 أيام` : null} />
      </div>

      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold text-slate-900">{archived ? 'البرامج المؤرشفة' : 'البرامج'}</h2>
          <button className="btn-ghost !py-1.5 text-xs" onClick={() => setArchived((a) => !a)}>
            <Archive size={15} /> {archived ? 'عرض البرامج النشطة' : 'عرض المؤرشفة'}
          </button>
        </div>

        {programs.loading ? <PageLoading /> : programs.error ? <ErrorBox error={programs.error} onRetry={programs.reload} /> :
          programs.data.length === 0 ? (
            <EmptyState icon={FolderKanban}
              title={archived ? 'ما فيه برامج مؤرشفة' : 'ما فيه برامج للحين'}
              text={archived ? null : 'ابدأ بإنشاء أول برنامج، وحدد شعاره وألوانه.'}
              action={!archived && <Link to="/programs/new" className="btn-primary"><Plus size={18} /> برنامج جديد</Link>} />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {programs.data.map((p) => (
                <Link key={p.id} to={`/programs/${p.id}`} className="card group overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
                  <ProgramBanner program={p} />
                  <div className="p-5">
                    <h3 className="font-bold text-slate-900 group-hover:text-brand-600">{p.name}</h3>
                    {p.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{p.description}</p>}
                    <div className="mt-4 flex gap-4 text-xs font-semibold text-slate-500">
                      <span>{p.survey_count} استبيان</span>
                      <span>{p.response_count} إجابة</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
      </div>
    </div>
  );
}
