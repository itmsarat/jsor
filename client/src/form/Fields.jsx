// حقول الإجابة لكل نوع سؤال (تُستخدم في الاستبيان العام وفي المعاينة)
import { useMemo, useState } from 'react';
import { Star, Heart, ChevronUp, ChevronDown, Check } from 'lucide-react';
import { scaleRange, YES_NO } from '@shared/survey.js';
import Html from './Html.jsx';

const inputCls = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[15px] outline-none transition ' +
  'focus:border-[color:var(--p)] focus:ring-4 focus:ring-[color:var(--p-ring)]';

const labelsOf = (list) => (list || []).map((o) => o.label);

function useShuffled(options, shuffle) {
  return useMemo(() => {
    const list = [...(options || [])];
    if (!shuffle) return list;
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }, [options, shuffle]);
}

// زر اختيار (دائري أو مربع) بلون البرنامج
function ChoiceRow({ checked, onClick, square, children }) {
  return (
    <button type="button" role={square ? 'checkbox' : 'radio'} aria-checked={checked} onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-right text-[15px] transition
        ${checked ? 'border-[color:var(--p)] bg-[color:var(--p-soft)]' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}>
      <span className={`flex h-5 w-5 shrink-0 items-center justify-center border-2 ${square ? 'rounded-md' : 'rounded-full'}
        ${checked ? 'border-[color:var(--p)]' : 'border-slate-300'} ${checked && square ? 'bg-[color:var(--p)]' : ''}`}>
        {checked && (square ? <Check size={14} className="text-white" strokeWidth={3} /> : <span className="h-2.5 w-2.5 rounded-full bg-[color:var(--p)]" />)}
      </span>
      <span className="min-w-0 flex-1 break-words">{children}</span>
    </button>
  );
}

function RadioField({ item, value, onChange }) {
  const opts = useShuffled(item.options, item.shuffle);
  const labels = labelsOf(item.options);
  const isOther = value != null && value !== '' && !labels.includes(value);
  const [otherOn, setOtherOn] = useState(isOther);
  const [otherText, setOtherText] = useState(isOther ? value : '');
  return (
    <div className="space-y-2" role="radiogroup">
      {opts.map((o) => (
        <ChoiceRow key={o.id} checked={!otherOn && value === o.label} onClick={() => { setOtherOn(false); onChange(o.label); }}>
          {o.label}
        </ChoiceRow>
      ))}
      {item.other && (
        <ChoiceRow checked={otherOn} onClick={() => { setOtherOn(true); onChange(otherText); }}>
          <span className="flex items-center gap-2">
            أخرى:
            <input className="min-w-0 flex-1 border-b border-slate-300 bg-transparent px-1 py-0.5 outline-none focus:border-[color:var(--p)]"
              value={otherText} onClick={(e) => e.stopPropagation()}
              onChange={(e) => { setOtherOn(true); setOtherText(e.target.value); onChange(e.target.value); }} />
          </span>
        </ChoiceRow>
      )}
    </div>
  );
}

function CheckboxField({ item, value, onChange }) {
  const opts = useShuffled(item.options, item.shuffle);
  const labels = labelsOf(item.options);
  const vals = Array.isArray(value) ? value : [];
  const otherVal = vals.find((v) => !labels.includes(v));
  const [otherOn, setOtherOn] = useState(otherVal !== undefined);
  const [otherText, setOtherText] = useState(otherVal || '');
  const chosen = vals.filter((v) => labels.includes(v));
  const emit = (list, on = otherOn, text = otherText) => onChange([...list, ...(on && text ? [text] : [])]);
  const toggle = (l) => emit(chosen.includes(l) ? chosen.filter((x) => x !== l) : [...chosen, l]);
  return (
    <div className="space-y-2">
      {opts.map((o) => (
        <ChoiceRow key={o.id} square checked={chosen.includes(o.label)} onClick={() => toggle(o.label)}>{o.label}</ChoiceRow>
      ))}
      {item.other && (
        <ChoiceRow square checked={otherOn} onClick={() => { setOtherOn(!otherOn); emit(chosen, !otherOn); }}>
          <span className="flex items-center gap-2">
            أخرى:
            <input className="min-w-0 flex-1 border-b border-slate-300 bg-transparent px-1 py-0.5 outline-none focus:border-[color:var(--p)]"
              value={otherText} onClick={(e) => e.stopPropagation()}
              onChange={(e) => { setOtherOn(true); setOtherText(e.target.value); emit(chosen, true, e.target.value); }} />
          </span>
        </ChoiceRow>
      )}
      {(item.minSelect > 0 || item.maxSelect > 0) && (
        <p className="text-xs text-slate-500">
          {item.minSelect > 0 && `اختر ${item.minSelect} على الأقل`}
          {item.minSelect > 0 && item.maxSelect > 0 && ' • '}
          {item.maxSelect > 0 && `${item.maxSelect} كحد أقصى`}
        </p>
      )}
    </div>
  );
}

function ScaleField({ item, value, onChange }) {
  const [lo, hi] = scaleRange(item);
  const nums = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const nps = item.type === 'nps';
  return (
    <div>
      <div className="flex flex-wrap gap-1.5" dir="ltr">
        {nums.map((n) => (
          <button type="button" key={n} onClick={() => onChange(n)} aria-pressed={value === n}
            className={`h-11 min-w-[2.75rem] flex-1 rounded-xl border text-[15px] font-bold transition
              ${value === n ? 'border-[color:var(--p)] bg-[color:var(--p)] text-white' : 'border-slate-200 bg-white hover:border-slate-400'}`}>
            {n}
          </button>
        ))}
      </div>
      {(item.minLabel || item.maxLabel || nps) && (
        <div className="mt-2 flex justify-between text-xs text-slate-500" dir="ltr">
          <span>{item.minLabel || (nps ? 'غير محتمل أبداً' : '')}</span>
          <span>{item.maxLabel || (nps ? 'محتمل جداً' : '')}</span>
        </div>
      )}
    </div>
  );
}

function RatingField({ item, value, onChange }) {
  const [, hi] = scaleRange(item);
  const [hover, setHover] = useState(0);
  const Icon = item.icon === 'heart' ? Heart : Star;
  const shown = hover || value || 0;
  return (
    <div className="flex flex-wrap gap-1" onMouseLeave={() => setHover(0)}>
      {Array.from({ length: hi }, (_, i) => i + 1).map((n) => (
        <button type="button" key={n} onClick={() => onChange(n)} onMouseEnter={() => setHover(n)} aria-label={`${n} من ${hi}`}
          className="rounded-lg p-1 transition hover:scale-110">
          <Icon size={34} strokeWidth={1.5}
            className={n <= shown ? 'fill-[color:var(--p)] text-[color:var(--p)]' : 'text-slate-300'} />
        </button>
      ))}
    </div>
  );
}

function RankingField({ item, value, onChange }) {
  const labels = labelsOf(item.options);
  const order = Array.isArray(value) && value.length === labels.length ? value : labels;
  const move = (i, d) => {
    const next = [...order];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-2">
      {order.map((l, i) => (
        <div key={l} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[color:var(--p-soft2)] text-sm font-bold text-[color:var(--p)]">{i + 1}</span>
          <span className="flex-1 text-[15px]">{l}</span>
          <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-25" aria-label="لأعلى"><ChevronUp size={18} /></button>
          <button type="button" disabled={i === order.length - 1} onClick={() => move(i, 1)} className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-25" aria-label="لأسفل"><ChevronDown size={18} /></button>
        </div>
      ))}
      {!Array.isArray(value) && (
        <button type="button" onClick={() => onChange(labels)} className="text-xs font-bold text-[color:var(--p)] hover:underline">
          الترتيب الحالي مناسب
        </button>
      )}
    </div>
  );
}

function GridField({ item, value, onChange }) {
  const multi = item.type === 'grid_checkbox';
  const v = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const set = (row, col) => {
    const next = { ...v };
    if (multi) {
      const cur = next[row] || [];
      next[row] = cur.includes(col) ? cur.filter((c) => c !== col) : [...cur, col];
      if (!next[row].length) delete next[row];
    } else next[row] = col;
    onChange(next);
  };
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-max border-separate border-spacing-y-1.5 text-sm">
        <thead>
          <tr>
            <th />
            {(item.cols || []).map((c) => <th key={c.id} className="px-2 pb-1 text-center text-xs font-semibold text-slate-500">{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {(item.rows || []).map((r) => (
            <tr key={r.id} className="bg-slate-50">
              <td className="rounded-r-xl px-3 py-2.5 font-semibold">{r.label}</td>
              {(item.cols || []).map((c, ci, arr) => {
                const on = multi ? (v[r.label] || []).includes(c.label) : v[r.label] === c.label;
                return (
                  <td key={c.id} className={`px-2 text-center ${ci === arr.length - 1 ? 'rounded-l-xl' : ''}`}>
                    <button type="button" onClick={() => set(r.label, c.label)} aria-label={`${r.label}: ${c.label}`}
                      className={`mx-auto flex h-5 w-5 items-center justify-center border-2 ${multi ? 'rounded-md' : 'rounded-full'}
                        ${on ? 'border-[color:var(--p)]' : 'border-slate-300 bg-white'} ${on && multi ? 'bg-[color:var(--p)]' : ''}`}>
                      {on && (multi ? <Check size={13} className="text-white" strokeWidth={3} /> : <span className="h-2.5 w-2.5 rounded-full bg-[color:var(--p)]" />)}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function youtubeId(url) {
  const m = String(url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  return m ? m[1] : null;
}

// عناصر العرض (عنوان، صورة، فيديو، فاصل)
export function DisplayItem({ item }) {
  if (item.type === 'divider') return <hr className="my-2 border-slate-200" />;
  if (item.type === 'heading') {
    return (
      <div className="px-1 pt-2">
        {item.title && <h3 className="text-lg font-extrabold">{item.title}</h3>}
        <Html html={item.description} className="mt-1 text-[15px] text-slate-600" />
      </div>
    );
  }
  if (item.type === 'image') {
    return item.url ? (
      <figure>
        <img src={item.url} alt={item.title || ''} className="mx-auto max-h-[480px] rounded-xl object-contain" />
        {item.title && <figcaption className="mt-2 text-center text-sm text-slate-500">{item.title}</figcaption>}
      </figure>
    ) : null;
  }
  if (item.type === 'video') {
    const id = youtubeId(item.url);
    return id ? (
      <figure>
        <div className="aspect-video overflow-hidden rounded-xl bg-black">
          <iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${id}`} title={item.title || 'فيديو'}
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
        </div>
        {item.title && <figcaption className="mt-2 text-center text-sm text-slate-500">{item.title}</figcaption>}
      </figure>
    ) : null;
  }
  return null;
}

// حقل الإجابة حسب نوع السؤال
export function AnswerField({ item, value, onChange, id }) {
  const t = item.type;
  const text = (props) => (
    <input id={id} className={inputCls} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...props} />
  );
  switch (t) {
    case 'short': return text({ maxLength: Number(item.maxLength) || 300, placeholder: item.placeholder || 'إجابتك' });
    case 'paragraph':
      return <textarea id={id} rows={4} className={`${inputCls} min-h-[110px] resize-y`} value={value ?? ''}
        maxLength={Number(item.maxLength) || 5000} placeholder={item.placeholder || 'إجابتك'} onChange={(e) => onChange(e.target.value)} />;
    case 'email': return text({ type: 'email', dir: 'ltr', autoComplete: 'email', placeholder: 'name@example.com', className: `${inputCls} text-left` });
    case 'phone': return text({ type: 'tel', dir: 'ltr', autoComplete: 'tel', inputMode: 'tel', placeholder: '05XXXXXXXX', maxLength: 16, className: `${inputCls} text-left` });
    case 'url': return text({ type: 'url', dir: 'ltr', placeholder: 'https://', className: `${inputCls} text-left` });
    case 'number': return text({ inputMode: 'decimal', dir: 'ltr', placeholder: '0', className: `${inputCls} text-left sm:max-w-xs` });
    case 'date': return text({ type: 'date', className: `${inputCls} sm:max-w-xs` });
    case 'time': return text({ type: 'time', className: `${inputCls} sm:max-w-xs` });
    case 'datetime': return text({ type: 'datetime-local', className: `${inputCls} sm:max-w-xs` });
    case 'radio': return <RadioField item={item} value={value} onChange={onChange} />;
    case 'checkbox': return <CheckboxField item={item} value={value} onChange={onChange} />;
    case 'dropdown':
      return (
        <select id={id} className={`${inputCls} sm:max-w-sm`} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          <option value="">اختر…</option>
          {(item.options || []).map((o) => <option key={o.id} value={o.label}>{o.label}</option>)}
        </select>
      );
    case 'yesno':
      return (
        <div className="grid max-w-sm grid-cols-2 gap-2">
          {YES_NO.map((l) => (
            <button type="button" key={l} onClick={() => onChange(l)} aria-pressed={value === l}
              className={`rounded-xl border py-3 text-[15px] font-bold transition
                ${value === l ? 'border-[color:var(--p)] bg-[color:var(--p)] text-white' : 'border-slate-200 bg-white hover:border-slate-400'}`}>
              {l}
            </button>
          ))}
        </div>
      );
    case 'scale':
    case 'nps': return <ScaleField item={item} value={value} onChange={onChange} />;
    case 'rating': return <RatingField item={item} value={value} onChange={onChange} />;
    case 'ranking': return <RankingField item={item} value={value} onChange={onChange} />;
    case 'grid_radio':
    case 'grid_checkbox': return <GridField item={item} value={value} onChange={onChange} />;
    case 'consent':
      return (
        <ChoiceRow square checked={value === true} onClick={() => onChange(value === true ? false : true)}>
          {item.consentLabel || 'أوافق'}
        </ChoiceRow>
      );
    default: return null;
  }
}
