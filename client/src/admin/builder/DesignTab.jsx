// تبويب التصميم: يرث هوية البرنامج، أو تخصيص خاص لهذا الاستبيان
import { resolveTheme } from '../../theme.js';
import ThemeControls from '../ThemeControls.jsx';

export default function DesignTab({ draft, setDraft, program }) {
  const custom = Object.keys(draft.theme || {}).length > 0;
  const programTheme = resolveTheme(program.theme);
  const theme = resolveTheme(program.theme, draft.theme);
  const setTheme = (patch) => setDraft((d) => ({ ...d, theme: { ...programTheme, ...d.theme, ...patch } }));

  return (
    <div className="space-y-6">
      <div className="card space-y-3 p-6">
        <h2 className="font-bold text-slate-900">هوية الاستبيان</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            [false, 'هوية البرنامج', `يستخدم شعار وألوان «${program.name}». أي تعديل على هوية البرنامج يظهر هنا تلقائياً.`],
            [true, 'تخصيص لهذا الاستبيان', 'ألوان وخط مختلفين لهذا الاستبيان فقط، مع بقاء شعار البرنامج.'],
          ].map(([v, title, text]) => (
            <button type="button" key={title} onClick={() => setDraft((d) => ({ ...d, theme: v ? { ...programTheme } : {} }))}
              className={`rounded-xl border-2 p-4 text-right transition ${custom === v ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:border-slate-300'}`}>
              <div className="font-bold text-slate-900">{title}</div>
              <div className="mt-1 text-xs leading-relaxed text-slate-500">{text}</div>
            </button>
          ))}
        </div>
      </div>
      {custom && (
        <div className="card p-6">
          <ThemeControls theme={theme} setTheme={setTheme} hasCover={Boolean(program.cover_url)} />
        </div>
      )}
    </div>
  );
}
