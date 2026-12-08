// ملخص الإجابات: رسم لكل سؤال حسب نوعه
import { useState } from 'react';
import { scaleRange } from '@shared/survey.js';
import { formatValue } from './model.js';

const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

function Bars({ data, total, color = '#1A8CB3' }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="space-y-2">
      {data.map((d) => (
        <div key={d.label} className="grid grid-cols-[minmax(80px,30%)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-slate-700" title={d.label}>{d.label}</span>
          <div className="h-6 overflow-hidden rounded-md bg-slate-100">
            <div className="h-full rounded-md transition-all" style={{ width: `${(d.count / max) * 100}%`, background: d.color || color, minWidth: d.count ? 4 : 0 }} />
          </div>
          <span className="w-20 text-left text-xs font-semibold tabular-nums text-slate-500" dir="ltr">{d.count} ({pct(d.count, total)}%)</span>
        </div>
      ))}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 px-4 py-2.5 text-center">
      <div className="text-xl font-extrabold tabular-nums text-slate-900">{value}</div>
      <div className="text-[11px] text-slate-500">{label}</div>
    </div>
  );
}

function TextList({ values }) {
  const [all, setAll] = useState(false);
  const [q, setQ] = useState('');
  const list = values.filter((v) => !q || v.includes(q));
  const shown = all ? list : list.slice(0, 8);
  return (
    <div>
      {values.length > 8 && <input className="input mb-3 !py-2" placeholder="بحث في الإجابات…" value={q} onChange={(e) => setQ(e.target.value)} />}
      <ul className="max-h-96 space-y-1.5 overflow-y-auto">
        {shown.map((v, i) => <li key={i} className="whitespace-pre-line rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{v}</li>)}
      </ul>
      {list.length > 8 && (
        <button className="mt-2 text-xs font-bold text-brand-600 hover:underline" onClick={() => setAll(!all)}>
          {all ? 'عرض أقل' : `عرض الكل (${list.length})`}
        </button>
      )}
    </div>
  );
}

function QuestionSummary({ item, responses }) {
  const values = responses.map((r) => r.answers?.[item.id]).filter((v) => v != null && v !== '');
  const n = values.length;
  const t = item.type;
  let body;

  if (!n) {
    body = <p className="text-sm text-slate-400">ما فيه إجابات على هذا السؤال.</p>;
  } else if (['radio', 'dropdown', 'yesno', 'checkbox'].includes(t)) {
    const labels = t === 'yesno' ? ['نعم', 'لا'] : (item.options || []).map((o) => o.label);
    const counts = Object.fromEntries(labels.map((l) => [l, 0]));
    let other = 0;
    values.flat().forEach((v) => { if (v in counts) counts[v]++; else other++; });
    const data = labels.map((l) => ({ label: l, count: counts[l] }));
    if (other) data.push({ label: 'أخرى', count: other, color: '#94a3b8' });
    const otherTexts = values.flat().filter((v) => !labels.includes(v));
    body = (
      <>
        <Bars data={t === 'checkbox' ? data : data} total={n} />
        {t === 'checkbox' && <p className="mt-2 text-xs text-slate-400">النسبة من عدد المجيبين ({n})، والمجيب يقدر يختار أكثر من خيار.</p>}
        {otherTexts.length > 0 && (
          <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold text-slate-500">إجابات «أخرى» ({otherTexts.length})</summary>
            <div className="mt-2"><TextList values={otherTexts} /></div>
          </details>
        )}
      </>
    );
  } else if (['scale', 'rating', 'nps'].includes(t)) {
    const [lo, hi] = scaleRange(item);
    const nums = values.map(Number);
    const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
    const data = [];
    for (let i = hi; i >= lo; i--) {
      data.push({ label: String(i), count: nums.filter((x) => x === i).length,
        color: t === 'nps' ? (i >= 9 ? '#16a34a' : i >= 7 ? '#eab308' : '#dc2626') : undefined });
    }
    let extra = null;
    if (t === 'nps') {
      const prom = nums.filter((x) => x >= 9).length, det = nums.filter((x) => x <= 6).length;
      extra = <Stat label="مؤشر NPS (من -100 إلى 100)" value={Math.round(((prom - det) / nums.length) * 100)} />;
    }
    body = (
      <div className="grid gap-5 md:grid-cols-[170px_1fr]">
        <div className="space-y-2">
          <Stat label={`المتوسط من ${hi}`} value={avg.toFixed(2)} />
          {extra}
        </div>
        <Bars data={data} total={n} />
      </div>
    );
  } else if (t === 'number') {
    const nums = values.map(Number).filter(Number.isFinite);
    const sum = nums.reduce((a, b) => a + b, 0);
    body = (
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="المتوسط" value={(sum / nums.length).toFixed(2)} />
        <Stat label="المجموع" value={sum} />
        <Stat label="الأقل" value={Math.min(...nums)} />
        <Stat label="الأعلى" value={Math.max(...nums)} />
      </div>
    );
  } else if (t === 'ranking') {
    const labels = (item.options || []).map((o) => o.label);
    const avg = labels.map((l) => {
      const ranks = values.map((v) => v.indexOf(l) + 1).filter((x) => x > 0);
      return { label: l, rank: ranks.reduce((a, b) => a + b, 0) / (ranks.length || 1) };
    }).sort((a, b) => a.rank - b.rank);
    body = (
      <ol className="space-y-1.5">
        {avg.map((a, i) => (
          <li key={a.label} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-600 text-xs font-bold text-white">{i + 1}</span>
            <span className="flex-1">{a.label}</span>
            <span className="text-xs text-slate-500">متوسط الترتيب {a.rank.toFixed(1)}</span>
          </li>
        ))}
      </ol>
    );
  } else if (t === 'grid_radio' || t === 'grid_checkbox') {
    const rows = (item.rows || []).map((r) => r.label);
    const cols = (item.cols || []).map((c) => c.label);
    body = (
      <div className="overflow-x-auto">
        <table className="w-full min-w-max text-sm">
          <thead><tr><th />{cols.map((c) => <th key={c} className="px-2 pb-2 text-xs font-semibold text-slate-500">{c}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => {
              const cnt = cols.map((c) => values.filter((v) => [].concat(v?.[r] ?? []).includes(c)).length);
              const max = Math.max(1, ...cnt);
              return (
                <tr key={r} className="border-t border-slate-100">
                  <td className="py-2 pl-3 font-semibold">{r}</td>
                  {cnt.map((x, i) => (
                    <td key={i} className="p-1 text-center">
                      <div className="rounded-md py-1.5 text-xs font-bold" style={{ background: `rgba(26,140,179,${0.08 + (x / max) * 0.6})`, color: x / max > 0.6 ? '#fff' : '#0f172a' }}>{x}</div>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  } else if (t === 'consent') {
    body = <Stat label="وافقوا" value={n} />;
  } else {
    body = <TextList values={values.map((v) => formatValue(item, v)).reverse()} />;
  }

  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <h3 className="font-bold text-slate-900">{item.title || 'سؤال بدون عنوان'}</h3>
        <span className="shrink-0 text-xs font-semibold text-slate-400">{n} إجابة</span>
      </div>
      {body}
    </section>
  );
}

// الإجابات حسب الأيام (آخر 30 يوم)
export function Timeline({ responses }) {
  const days = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push({ d, count: 0 });
  }
  responses.forEach((r) => {
    const c = new Date(r.created_at);
    c.setHours(0, 0, 0, 0);
    const slot = days.find((x) => x.d.getTime() === c.getTime());
    if (slot) slot.count++;
  });
  const max = Math.max(1, ...days.map((x) => x.count));
  return (
    <section className="card p-5 sm:p-6">
      <h3 className="mb-4 font-bold text-slate-900">الإجابات خلال آخر 30 يوم</h3>
      <div className="flex h-32 items-end gap-1" dir="ltr">
        {days.map((x) => (
          <div key={x.d.toISOString()} className="group relative flex-1">
            <div className="rounded-t bg-brand-500 transition group-hover:bg-brand-700" style={{ height: `${(x.count / max) * 120}px`, minHeight: x.count ? 3 : 1, opacity: x.count ? 1 : 0.15 }} />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-[11px] text-white group-hover:block">
              {x.d.toLocaleDateString('ar-SA', { day: 'numeric', month: 'short' })}: {x.count}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Summary({ columns, responses }) {
  return (
    <div className="space-y-5">
      <Timeline responses={responses} />
      {columns.map((c) => <QuestionSummary key={c.id} item={c} responses={responses} />)}
    </div>
  );
}
