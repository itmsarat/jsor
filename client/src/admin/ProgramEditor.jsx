import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowRight, Check, Monitor } from 'lucide-react';
import { api } from '../api.js';
import { PageLoading, Spinner, useToast } from '../ui.jsx';
import { DEFAULT_THEME, resolveTheme, headerStyle } from '../theme.js';
import ImageUpload from './ImageUpload.jsx';
import ThemeControls from './ThemeControls.jsx';

const EMPTY = { name: '', description: '', logo_url: null, cover_url: null, theme: { ...DEFAULT_THEME } };

// معاينة حية لشكل الاستبيان بهوية البرنامج
function Preview({ program }) {
  const t = resolveTheme(program.theme);
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-card" style={{ background: t.background, fontFamily: `'${t.font}', sans-serif`, color: t.text }}>
      <div className="relative px-6 pb-8 pt-10 text-center text-white" style={headerStyle(t, program.cover_url)}>
        {program.logo_url && (
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white p-2 shadow-lg">
            <img src={program.logo_url} alt="" className="max-h-full max-w-full object-contain" />
          </div>
        )}
        <div className="text-xs font-bold opacity-90">{program.name || 'اسم البرنامج'}</div>
        <div className="mt-1 text-xl font-extrabold">عنوان الاستبيان</div>
      </div>
      <div className="space-y-3 p-5">
        <div className="rounded-xl bg-white p-4 shadow-sm" style={{ borderTop: `4px solid ${t.primary}` }}>
          <div className="text-sm font-bold">ما مدى رضاك عن البرنامج؟ <span className="text-red-500">*</span></div>
          <div className="mt-3 space-y-2 text-sm">
            {['راضٍ جداً', 'راضٍ', 'غير راضٍ'].map((o, i) => (
              <div key={o} className="flex items-center gap-2 rounded-lg border px-3 py-2"
                style={i === 0 ? { borderColor: t.primary, background: t.primary + '0f' } : { borderColor: '#e2e8f0' }}>
                <span className="flex h-4 w-4 items-center justify-center rounded-full border-2" style={{ borderColor: i === 0 ? t.primary : '#cbd5e1' }}>
                  {i === 0 && <span className="h-2 w-2 rounded-full" style={{ background: t.primary }} />}
                </span>
                {o}
              </div>
            ))}
          </div>
        </div>
        <button type="button" className="w-full rounded-xl py-2.5 text-sm font-bold text-white" style={{ background: t.primary }}>إرسال</button>
      </div>
    </div>
  );
}

export default function ProgramEditor() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [p, setP] = useState(id ? null : EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.get(`/api/admin/programs/${id}`)
      .then((data) => setP({ ...data, theme: resolveTheme(data.theme) }))
      .catch((e) => { toast(e.message, 'error'); nav('/'); });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return <PageLoading />;

  const set = (patch) => setP((x) => ({ ...x, ...patch }));
  const setTheme = (patch) => setP((x) => ({ ...x, theme: { ...x.theme, ...patch } }));

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = { name: p.name, description: p.description, logo_url: p.logo_url, cover_url: p.cover_url, theme: p.theme };
      const saved = id ? await api.put(`/api/admin/programs/${id}`, body) : await api.post('/api/admin/programs', body);
      toast(id ? 'تم حفظ التعديلات' : 'تم إنشاء البرنامج');
      nav(`/programs/${saved.id}`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to={id ? `/programs/${id}` : '/'} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"><ArrowRight size={20} /></Link>
          <h1 className="text-2xl font-extrabold text-slate-900">{id ? 'تعديل البرنامج' : 'برنامج جديد'}</h1>
        </div>
        <button className="btn-primary" disabled={saving}>{saving ? <Spinner /> : <Check size={18} />} حفظ</button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="card space-y-4 p-6">
            <h2 className="font-bold text-slate-900">المعلومات الأساسية</h2>
            <label className="block">
              <span className="label">اسم البرنامج <span className="text-red-500">*</span></span>
              <input className="input" required maxLength={120} value={p.name} onChange={(e) => set({ name: e.target.value })}
                placeholder="مثال: إيدياثون جسور" />
            </label>
            <label className="block">
              <span className="label">وصف مختصر</span>
              <textarea className="input min-h-[90px]" maxLength={2000} value={p.description}
                onChange={(e) => set({ description: e.target.value })} placeholder="نبذة عن البرنامج وأهدافه" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <ImageUpload label="الشعار" folder="logos" value={p.logo_url} onChange={(v) => set({ logo_url: v })}
                hint="PNG بخلفية شفافة أفضل" />
              <ImageUpload label="صورة الغلاف (اختياري)" folder="covers" value={p.cover_url}
                onChange={(v) => { set({ cover_url: v }); if (v) setTheme({ header: 'cover' }); }} hint="مقاس عريض، مثل 1600×500" />
            </div>
          </section>

          <section className="card space-y-5 p-6">
            <h2 className="font-bold text-slate-900">الهوية البصرية</h2>
            <ThemeControls theme={p.theme} setTheme={setTheme} hasCover={Boolean(p.cover_url)} />
          </section>
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-500"><Monitor size={16} /> معاينة حية</div>
          <Preview program={p} />
        </aside>
      </div>
    </form>
  );
}
