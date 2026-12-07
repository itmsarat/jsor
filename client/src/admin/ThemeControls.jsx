// أدوات الهوية البصرية: ألوان جاهزة، ألوان مخصصة، الخط، شكل الترويسة
import { FONTS, HEADERS, PRESETS } from '../theme.js';

export function ColorField({ label, value, onChange }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)}
          className="h-8 w-10 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
        <input className="w-full bg-transparent text-sm uppercase outline-none" dir="ltr" value={value}
          onChange={(e) => /^#[0-9a-f]{0,6}$/i.test(e.target.value) && onChange(e.target.value)} />
      </div>
    </label>
  );
}

export default function ThemeControls({ theme, setTheme, hasCover }) {
  return (
    <div className="space-y-5">
      <div>
        <span className="label">ألوان جاهزة</span>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((pr) => (
            <button type="button" key={pr.name} onClick={() => setTheme({ primary: pr.primary, secondary: pr.secondary, background: pr.background })}
              className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:border-slate-400">
              <span className="flex">
                <span className="h-4 w-4 rounded-full" style={{ background: pr.primary }} />
                <span className="-mr-1.5 h-4 w-4 rounded-full ring-2 ring-white" style={{ background: pr.secondary }} />
              </span>
              {pr.name}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ColorField label="اللون الأساسي" value={theme.primary} onChange={(v) => setTheme({ primary: v })} />
        <ColorField label="اللون الثانوي" value={theme.secondary} onChange={(v) => setTheme({ secondary: v })} />
        <ColorField label="الخلفية" value={theme.background} onChange={(v) => setTheme({ background: v })} />
        <ColorField label="لون النص" value={theme.text} onChange={(v) => setTheme({ text: v })} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">الخط</span>
          <select className="input" value={theme.font} onChange={(e) => setTheme({ font: e.target.value })}
            style={{ fontFamily: `'${theme.font}'` }}>
            {FONTS.map((f) => <option key={f} value={f} style={{ fontFamily: `'${f}'` }}>{f}</option>)}
          </select>
        </label>
        <div>
          <span className="label">شكل الترويسة</span>
          <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-slate-100 p-1">
            {HEADERS.map((hd) => (
              <button type="button" key={hd.id} onClick={() => setTheme({ header: hd.id })}
                disabled={hd.id === 'cover' && !hasCover}
                className={`rounded-lg py-1.5 text-xs font-bold transition disabled:opacity-40
                  ${theme.header === hd.id ? 'bg-white text-slate-900 shadow' : 'text-slate-500'}`}>
                {hd.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
