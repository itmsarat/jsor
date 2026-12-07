// بطاقة سؤال في المنشئ: عرض مختصر، وعند الضغط تتحول لمحرر كامل
import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Copy, Trash2, X, Plus, ImagePlus, FolderInput, GitBranch, TextAlignStart } from 'lucide-react';
import { newId, JUMP_TYPES, isInput } from '@shared/survey.js';
import { TYPES, GROUPS, convertItem, isOptionType } from './types.js';
import RichText from './RichText.jsx';
import ImageUpload from '../ImageUpload.jsx';
import { DisplayItem, AnswerField } from '../../form/Fields.jsx';

export function Toggle({ checked, onChange, label }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-600">
      {label}
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 rounded-full transition ${checked ? 'bg-brand-600' : 'bg-slate-300'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? 'right-0.5' : 'right-[18px]'}`} />
      </button>
    </label>
  );
}

const small = 'rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-brand-500';
const PREVIEW_VARS = { '--p': '#157396', '--p-soft': 'rgba(21,115,150,.06)', '--p-soft2': 'rgba(21,115,150,.12)', '--p-ring': 'rgba(21,115,150,.15)' };

function JumpSelect({ value, onChange, targets }) {
  return (
    <select className={`${small} max-w-[160px] !py-1 text-xs`} value={value || 'auto'} onChange={(e) => onChange(e.target.value)}>
      {targets.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
    </select>
  );
}

// قائمة خيارات قابلة للتعديل (تُستخدم للخيارات وصفوف وأعمدة الشبكة)
function OptionList({ list = [], onChange, kind, word = 'الخيار', addLabel = 'إضافة خيار', jumpTargets, jumps, onJump }) {
  const update = (i, label) => onChange(list.map((o, j) => (j === i ? { ...o, label } : o)));
  const remove = (i) => onChange(list.filter((_, j) => j !== i));
  const add = () => onChange([...list, { id: newId(), label: `${word} ${list.length + 1}` }]);

  // لصق عدة أسطر = عدة خيارات دفعة وحدة
  const onPaste = (i, e) => {
    const lines = e.clipboardData.getData('text').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (lines.length < 2) return;
    e.preventDefault();
    const next = [...list];
    next.splice(i, 1, ...lines.map((label, k) => (k === 0 ? { ...list[i], label } : { id: newId(), label })));
    onChange(next);
  };

  return (
    <div className="space-y-1.5">
      {list.map((o, i) => (
        <div key={o.id} className="group flex items-center gap-2">
          {kind === 'number'
            ? <span className="w-5 text-center text-xs font-bold text-slate-400">{i + 1}</span>
            : <span className={`h-4 w-4 shrink-0 border-2 border-slate-300 ${kind === 'checkbox' ? 'rounded' : 'rounded-full'}`} />}
          <input className="min-w-0 flex-1 border-b border-transparent bg-transparent py-1.5 text-sm outline-none hover:border-slate-200 focus:border-brand-500"
            value={o.label} onChange={(e) => update(i, e.target.value)} onPaste={(e) => onPaste(i, e)} />
          {jumpTargets && <JumpSelect value={jumps?.[o.id]} onChange={(t) => onJump(o.id, t)} targets={jumpTargets} />}
          <button type="button" onClick={() => remove(i)} disabled={list.length <= 1} title="حذف"
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-red-600 disabled:invisible sm:opacity-0 sm:group-hover:opacity-100">
            <X size={16} />
          </button>
        </div>
      ))}
      <button type="button" onClick={add} className="flex items-center gap-1.5 py-1 text-sm font-semibold text-brand-600 hover:underline">
        <Plus size={15} /> {addLabel}
      </button>
      {list.length < 3 && <p className="text-[11px] text-slate-400">تلميح: الصق قائمة (كل خيار في سطر) لإضافتها دفعة وحدة.</p>}
    </div>
  );
}

function NumField({ label, value, onChange, min, max, placeholder }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      {label}
      <input type="number" className={`${small} w-20`} dir="ltr" value={value ?? ''} min={min} max={max} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
    </label>
  );
}

// إعدادات خاصة بكل نوع
function TypeSettings({ item, set, jumpTargets }) {
  const t = item.type;
  const canJump = Boolean(jumpTargets) && JUMP_TYPES.includes(t);
  const [jumpOn, setJumpOn] = useState(Boolean(item.jumps && Object.keys(item.jumps).length));
  const showJumps = canJump && jumpOn;
  const onJump = (key, target) => set({ jumps: { ...(item.jumps || {}), [key]: target } });

  return (
    <div className="space-y-4">
      {isOptionType(t) && (
        <OptionList list={item.options} onChange={(options) => set({ options })}
          kind={t === 'checkbox' ? 'checkbox' : t === 'ranking' ? 'number' : 'radio'}
          jumpTargets={showJumps ? jumpTargets : null} jumps={item.jumps} onJump={onJump} />
      )}

      {(t === 'radio' || t === 'checkbox') && item.other && (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <span className={`h-4 w-4 shrink-0 border-2 border-slate-300 ${t === 'checkbox' ? 'rounded' : 'rounded-full'}`} />
          أخرى: <span className="flex-1 border-b border-dashed border-slate-300 text-xs text-slate-400">نص يكتبه المجيب</span>
          {showJumps && <JumpSelect value={item.jumps?.__other} onChange={(x) => onJump('__other', x)} targets={jumpTargets} />}
          <button type="button" className="rounded-md p-1 text-slate-400 hover:text-red-600" onClick={() => set({ other: false })}><X size={16} /></button>
        </div>
      )}

      {t === 'yesno' && showJumps && (
        <div className="space-y-2">
          {[['yes', 'نعم'], ['no', 'لا']].map(([k, l]) => (
            <div key={k} className="flex items-center gap-3 text-sm">
              <span className="w-10 font-semibold">{l}</span>
              <JumpSelect value={item.jumps?.[k]} onChange={(x) => onJump(k, x)} targets={jumpTargets} />
            </div>
          ))}
        </div>
      )}

      {(t === 'grid_radio' || t === 'grid_checkbox') && (
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-xs font-bold text-slate-500">الصفوف</div>
            <OptionList list={item.rows} onChange={(rows) => set({ rows })} kind="number" word="الصف" addLabel="إضافة صف" />
          </div>
          <div>
            <div className="mb-1 text-xs font-bold text-slate-500">الأعمدة</div>
            <OptionList list={item.cols} onChange={(cols) => set({ cols })} kind={t === 'grid_checkbox' ? 'checkbox' : 'radio'} word="العمود" addLabel="إضافة عمود" />
          </div>
        </div>
      )}

      {t === 'scale' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
            من
            <select className={small} value={item.min ?? 1} onChange={(e) => set({ min: Number(e.target.value) })}>
              {[0, 1].map((n) => <option key={n}>{n}</option>)}
            </select>
            إلى
            <select className={small} value={item.max ?? 5} onChange={(e) => set({ max: Number(e.target.value) })}>
              {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n}>{n}</option>)}
            </select>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input className={small} placeholder={`وصف ${item.min ?? 1} (اختياري) مثل: غير راضٍ`} value={item.minLabel || ''} onChange={(e) => set({ minLabel: e.target.value })} />
            <input className={small} placeholder={`وصف ${item.max ?? 5} (اختياري) مثل: راضٍ جداً`} value={item.maxLabel || ''} onChange={(e) => set({ maxLabel: e.target.value })} />
          </div>
        </div>
      )}

      {t === 'nps' && (
        <div className="grid gap-2 sm:grid-cols-2">
          <input className={small} placeholder="وصف 0" value={item.minLabel || ''} onChange={(e) => set({ minLabel: e.target.value })} />
          <input className={small} placeholder="وصف 10" value={item.maxLabel || ''} onChange={(e) => set({ maxLabel: e.target.value })} />
        </div>
      )}

      {t === 'rating' && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
          العدد
          <select className={small} value={item.max ?? 5} onChange={(e) => set({ max: Number(e.target.value) })}>
            {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n}>{n}</option>)}
          </select>
          الشكل
          <select className={small} value={item.icon || 'star'} onChange={(e) => set({ icon: e.target.value })}>
            <option value="star">نجوم</option>
            <option value="heart">قلوب</option>
          </select>
        </div>
      )}

      {t === 'number' && (
        <div className="flex flex-wrap items-center gap-4">
          <NumField label="أقل قيمة" value={item.min} onChange={(min) => set({ min })} />
          <NumField label="أكبر قيمة" value={item.max} onChange={(max) => set({ max })} />
          <Toggle label="أرقام صحيحة فقط" checked={Boolean(item.integer)} onChange={(integer) => set({ integer })} />
        </div>
      )}

      {(t === 'short' || t === 'paragraph') && (
        <div className="flex flex-wrap items-center gap-4">
          <NumField label="أقل عدد أحرف" value={item.minLength} min={0} onChange={(minLength) => set({ minLength })} />
          <NumField label="أكبر عدد أحرف" value={item.maxLength} min={1} placeholder={t === 'short' ? '300' : '5000'} onChange={(maxLength) => set({ maxLength })} />
        </div>
      )}

      {t === 'checkbox' && (
        <div className="flex flex-wrap items-center gap-4">
          <NumField label="أقل عدد اختيارات" value={item.minSelect} min={0} onChange={(minSelect) => set({ minSelect })} />
          <NumField label="أكبر عدد اختيارات" value={item.maxSelect} min={0} onChange={(maxSelect) => set({ maxSelect })} />
        </div>
      )}

      {t === 'consent' && (
        <label className="flex items-center gap-2 text-sm text-slate-600">
          نص زر الموافقة
          <input className={`${small} w-48`} value={item.consentLabel || ''} placeholder="أوافق" onChange={(e) => set({ consentLabel: e.target.value })} />
        </label>
      )}

      {t === 'image' && (
        <div className="max-w-sm"><ImageUpload label="الصورة" folder="items" value={item.url} onChange={(url) => set({ url })} /></div>
      )}

      {t === 'video' && (
        <input className="input" dir="ltr" placeholder="https://www.youtube.com/watch?v=..." value={item.url || ''} onChange={(e) => set({ url: e.target.value })} />
      )}

      {(t === 'radio' || t === 'checkbox' || t === 'dropdown' || t === 'yesno') && (
        <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-3">
          {(t === 'radio' || t === 'checkbox') && !item.other && (
            <button type="button" onClick={() => set({ other: true })} className="text-sm font-semibold text-brand-600 hover:underline">+ إضافة «أخرى»</button>
          )}
          {t !== 'yesno' && <Toggle label="ترتيب عشوائي للخيارات" checked={Boolean(item.shuffle)} onChange={(shuffle) => set({ shuffle })} />}
          {canJump && (
            <Toggle label={<span className="flex items-center gap-1"><GitBranch size={14} /> الانتقال لقسم حسب الإجابة</span>}
              checked={jumpOn} onChange={(on) => { setJumpOn(on); if (!on) set({ jumps: undefined }); }} />
          )}
        </div>
      )}
    </div>
  );
}

function TypePicker({ value, onChange }) {
  return (
    <select className="input !w-auto min-w-[190px] !py-2" value={value} onChange={(e) => onChange(e.target.value)}>
      {GROUPS.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.types.map((t) => <option key={t} value={t}>{TYPES[t].label}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

export default function ItemEditor({ item, active, onActivate, onChange, onDuplicate, onDelete, sections, sectionIndex, onMoveToSection, jumpTargets }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const style = { transform: CSS.Translate.toString(transform), transition, zIndex: isDragging ? 20 : undefined };
  const set = (patch) => onChange({ ...item, ...patch });
  const meta = TYPES[item.type] || {};
  const Icon = meta.icon;
  const input = isInput(item.type);
  const [showDesc, setShowDesc] = useState(Boolean(item.description));
  const noTitle = item.type === 'divider';

  return (
    <div ref={setNodeRef} style={style}
      className={`card relative transition ${active ? 'border-r-4 border-r-brand-500 shadow-lg' : 'cursor-pointer hover:border-slate-300'} ${isDragging ? 'opacity-80 shadow-2xl' : ''}`}
      onClick={() => !active && onActivate()}>
      <button type="button" {...attributes} {...listeners} title="اسحب لإعادة الترتيب" onClick={(e) => e.stopPropagation()}
        className="absolute left-1/2 top-0.5 -translate-x-1/2 cursor-grab touch-none rounded-md px-2 text-slate-300 hover:text-slate-500 active:cursor-grabbing">
        <GripVertical size={16} className="rotate-90" />
      </button>

      {!active ? (
        <div className="p-5 pt-6">
          {input ? (
            <>
              <div className="flex items-start gap-2">
                <div className="flex-1 font-bold text-slate-800">
                  {item.title || <span className="text-slate-400">سؤال بدون عنوان</span>}
                  {item.required && <span className="mr-1 text-red-500">*</span>}
                </div>
                <span className="chip shrink-0 bg-slate-100 text-slate-500">{Icon && <Icon size={13} />} {meta.label}</span>
              </div>
              <div className="pointer-events-none mt-3 opacity-70" style={PREVIEW_VARS}>
                <AnswerField item={item} value={undefined} onChange={() => {}} />
              </div>
            </>
          ) : (
            <div className="pointer-events-none" style={PREVIEW_VARS}>
              {item.type === 'image' && !item.url ? <div className="text-sm text-slate-400">صورة (لم تُرفع بعد)</div> :
                item.type === 'video' && !item.url ? <div className="text-sm text-slate-400">فيديو (أضف الرابط)</div> :
                  <DisplayItem item={item} />}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4 p-5 pt-6" onClick={(e) => e.stopPropagation()}>
          <div className="flex flex-wrap items-start gap-3">
            {!noTitle && (
              <input autoFocus className="input min-w-[200px] flex-1 !bg-slate-50 !text-base font-bold"
                placeholder={input ? 'السؤال' : item.type === 'heading' ? 'العنوان' : 'تعليق (اختياري)'}
                value={item.title || ''} onChange={(e) => set({ title: e.target.value })} />
            )}
            <TypePicker value={item.type} onChange={(t) => onChange(convertItem(item, t))} />
          </div>

          {(showDesc || item.type === 'heading') && (
            <RichText value={item.description} onChange={(description) => set({ description })} placeholder="وصف أو تعليمات (اختياري)" minimal />
          )}

          {input && item.image !== undefined && (
            <div className="max-w-xs"><ImageUpload label="صورة السؤال" folder="items" value={item.image} onChange={(image) => set({ image })} /></div>
          )}

          <TypeSettings item={item} set={set} jumpTargets={jumpTargets} />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="flex items-center gap-1">
              {!noTitle && item.type !== 'heading' && (
                <button type="button" onClick={() => setShowDesc((s) => !s)} title="وصف"
                  className={`rounded-lg p-2 hover:bg-slate-100 ${showDesc ? 'text-brand-600' : 'text-slate-500'}`}><TextAlignStart size={18} /></button>
              )}
              {input && (
                <button type="button" onClick={() => set({ image: item.image === undefined ? null : undefined })} title="صورة للسؤال"
                  className={`rounded-lg p-2 hover:bg-slate-100 ${item.image !== undefined ? 'text-brand-600' : 'text-slate-500'}`}><ImagePlus size={18} /></button>
              )}
              {sections.length > 1 && (
                <label className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100" title="نقل لقسم آخر">
                  <FolderInput size={18} />
                  <select className="absolute inset-0 cursor-pointer opacity-0" value={sectionIndex}
                    onChange={(e) => onMoveToSection(Number(e.target.value))}>
                    {sections.map((s, i) => <option key={s.id} value={i}>نقل إلى القسم {i + 1}{s.title ? `: ${s.title}` : ''}</option>)}
                  </select>
                </label>
              )}
              <button type="button" onClick={onDuplicate} title="تكرار" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Copy size={18} /></button>
              <button type="button" onClick={onDelete} title="حذف" className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={18} /></button>
            </div>
            {input && <Toggle label="إلزامي" checked={Boolean(item.required)} onChange={(required) => set({ required })} />}
          </div>
        </div>
      )}
    </div>
  );
}
