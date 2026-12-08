// تبويب الإجابات: ملخص بالرسوم، جدول، عرض إجابة فردية، تصدير
import { useMemo, useState } from 'react';
import { BarChart3, Table2, Download, RefreshCw, Trash2, Search, ChevronRight, ChevronLeft, Inbox, Printer, Smartphone, Monitor } from 'lucide-react';
import { api } from '../../api.js';
import { useLoad, PageLoading, ErrorBox, EmptyState, Modal, useToast } from '../../ui.jsx';
import { buildColumns, formatValue, fmtDateTime, fmtDuration, exportCsv } from './model.js';
import Summary from './Summary.jsx';

function StatCard({ label, value }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">{value}</div>
    </div>
  );
}

function ResponseDetail({ r, columns, onPrev, onNext, onDelete, index, total }) {
  return (
    <div className="space-y-4" id="print-area">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm">
        <div>
          <span className="font-extrabold text-slate-900">إجابة رقم <bdi>{r.number}</bdi></span>
          <span className="mr-3 text-slate-500">{fmtDateTime(r.created_at)}</span>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          {r.meta?.device && <span className="flex items-center gap-1">{r.meta.device === 'mobile' ? <Smartphone size={14} /> : <Monitor size={14} />} {r.meta.device === 'mobile' ? 'جوال' : 'كمبيوتر'}</span>}
          {r.meta?.seconds != null && <span>المدة: {fmtDuration(r.meta.seconds)}</span>}
        </div>
      </div>
      <dl className="divide-y divide-slate-100">
        {columns.map((c) => {
          const v = formatValue(c, r.answers?.[c.id]);
          return (
            <div key={c.id} className="py-3">
              <dt className="text-xs font-bold text-slate-500">{c.title || 'سؤال بدون عنوان'}</dt>
              <dd className={`mt-1 whitespace-pre-line text-[15px] ${v ? 'text-slate-900' : 'text-slate-300'}`}>{v || '—'}</dd>
            </div>
          );
        })}
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 print:hidden">
        <div className="flex items-center gap-1">
          <button className="btn-secondary !px-3 !py-2" onClick={onPrev} disabled={index === 0}><ChevronRight size={17} /> السابقة</button>
          <span className="px-2 text-xs text-slate-500">{index + 1} من {total}</span>
          <button className="btn-secondary !px-3 !py-2" onClick={onNext} disabled={index === total - 1}>التالية <ChevronLeft size={17} /></button>
        </div>
        <div className="flex gap-1">
          <button className="btn-ghost !px-3 !py-2" onClick={() => window.print()}><Printer size={16} /> طباعة</button>
          <button className="btn-danger !px-3 !py-2" onClick={onDelete}><Trash2 size={16} /> حذف</button>
        </div>
      </div>
    </div>
  );
}

export default function ResponsesTab({ survey, title, onCountChange }) {
  const toast = useToast();
  const data = useLoad(() => api.get(`/api/admin/surveys/${survey.id}/responses`), [survey.id]);
  const [view, setView] = useState('summary');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [openIdx, setOpenIdx] = useState(null);

  const columns = useMemo(() => buildColumns(data.data?.versions || []), [data.data]);
  const responses = data.data?.responses || [];
  const filtered = useMemo(() => {
    if (!q.trim()) return responses;
    const needle = q.trim().toLowerCase();
    return responses.filter((r) => String(r.number) === needle.replace('#', '') ||
      columns.some((c) => formatValue(c, r.answers?.[c.id]).toLowerCase().includes(needle)));
  }, [responses, columns, q]);

  if (data.loading) return <PageLoading />;
  if (data.error) return <ErrorBox error={data.error} onRetry={data.reload} />;

  async function remove(ids) {
    if (!confirm(ids.length === 1 ? 'حذف هذه الإجابة نهائياً؟' : `حذف ${ids.length} إجابة نهائياً؟`)) return false;
    try {
      const { deleted } = await api.post(`/api/admin/surveys/${survey.id}/responses/delete`, { ids });
      const gone = new Set(ids);
      const left = responses.filter((r) => !gone.has(r.id));
      data.setData({ ...data.data, responses: left });
      setSelected(new Set());
      onCountChange?.(left.length);
      toast(`تم حذف ${deleted} إجابة`);
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  }

  if (!responses.length) {
    return (
      <EmptyState icon={Inbox} title="ما وصلت إجابات للحين"
        text={survey.published_version ? 'شارك رابط الاستبيان من تبويب «المشاركة»، والإجابات تظهر هنا أول بأول.' : 'انشر الاستبيان وشارك رابطه، والإجابات تظهر هنا.'}
        action={<button className="btn-secondary" onClick={data.reload}><RefreshCw size={16} /> تحديث</button>} />
    );
  }

  const week = responses.filter((r) => Date.now() - new Date(r.created_at) < 7 * 864e5).length;
  const secs = responses.map((r) => r.meta?.seconds).filter((s) => s != null).sort((a, b) => a - b);
  const median = secs.length ? secs[Math.floor(secs.length / 2)] : null;
  const allChecked = filtered.length > 0 && filtered.every((r) => selected.has(r.id));
  const open = openIdx != null ? filtered[openIdx] : null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="كل الإجابات" value={responses.length} />
        <StatCard label="آخر 7 أيام" value={week} />
        <StatCard label="متوسط مدة التعبئة" value={median != null ? fmtDuration(median) : '—'} />
        <StatCard label="آخر إجابة" value={<span className="text-base">{fmtDateTime(responses[0].created_at)}</span>} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {[['summary', 'الملخص', BarChart3], ['table', 'كل الإجابات', Table2]].map(([v, l, I]) => (
            <button key={v} onClick={() => setView(v)}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-bold ${view === v ? 'bg-white shadow' : 'text-slate-500'}`}>
              <I size={16} /> {l}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <button className="btn-ghost !py-2" onClick={data.reload} title="تحديث"><RefreshCw size={16} /> تحديث</button>
        <button className="btn-primary !py-2" onClick={() => exportCsv(title, columns, responses)}><Download size={16} /> تصدير Excel</button>
      </div>

      {view === 'summary' ? <Summary columns={columns} responses={responses} /> : (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-3">
            <div className="relative min-w-[220px] flex-1">
              <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className="input !py-2 pr-9" placeholder="ابحث في الإجابات أو برقم الإجابة…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            {selected.size > 0 && (
              <button className="btn-danger !py-2" onClick={() => remove([...selected])}><Trash2 size={16} /> حذف المحدد ({selected.size})</button>
            )}
            <span className="text-xs text-slate-500">{filtered.length} إجابة</span>
          </div>
          <div className="max-h-[70vh] overflow-auto">
            <table className="w-full min-w-max text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="w-10 p-3">
                    <input type="checkbox" checked={allChecked} aria-label="تحديد الكل"
                      onChange={() => setSelected(allChecked ? new Set() : new Set(filtered.map((r) => r.id)))} />
                  </th>
                  <th className="p-3 text-right font-bold">#</th>
                  <th className="p-3 text-right font-bold">التاريخ</th>
                  {columns.map((c) => <th key={c.id} className="max-w-[240px] truncate p-3 text-right font-bold" title={c.title}>{c.title || 'سؤال'}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r, i) => (
                  <tr key={r.id} className="cursor-pointer hover:bg-brand-50/50" onClick={() => setOpenIdx(i)}>
                    <td className="p-3" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={selected.has(r.id)} aria-label={`تحديد ${r.number}`}
                        onChange={() => setSelected((s) => { const n = new Set(s); n.has(r.id) ? n.delete(r.id) : n.add(r.id); return n; })} />
                    </td>
                    <td className="p-3 font-bold tabular-nums text-slate-900">{r.number}</td>
                    <td className="whitespace-nowrap p-3 text-slate-500">{fmtDateTime(r.created_at)}</td>
                    {columns.map((c) => (
                      <td key={c.id} className="max-w-[240px] truncate p-3 text-slate-700" title={formatValue(c, r.answers?.[c.id])}>
                        {formatValue(c, r.answers?.[c.id])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={Boolean(open)} onClose={() => setOpenIdx(null)} title="تفاصيل الإجابة" width="max-w-2xl">
        {open && (
          <ResponseDetail r={open} columns={columns} index={openIdx} total={filtered.length}
            onPrev={() => setOpenIdx((x) => Math.max(0, x - 1))}
            onNext={() => setOpenIdx((x) => Math.min(filtered.length - 1, x + 1))}
            onDelete={async () => {
              if (await remove([open.id])) setOpenIdx(filtered.length - 1 > 0 ? Math.min(openIdx, filtered.length - 2) : null);
            }} />
        )}
      </Modal>
    </div>
  );
}
