// تبويب الأسئلة: الأقسام والأسئلة مع السحب والإفلات
import { useState } from 'react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus, ChevronUp, ChevronDown, Copy, Trash2, Rows3, MoreHorizontal } from 'lucide-react';
import { newId } from '@shared/survey.js';
import { TYPES, GROUPS, newItem, cloneItem } from './types.js';
import ItemEditor from './ItemEditor.jsx';
import RichText from './RichText.jsx';

function AddMenu({ onAdd, onAddSection }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setOpen((o) => !o)} className="btn-secondary !py-2">
          <Plus size={17} /> إضافة سؤال أو عنصر
        </button>
        <button type="button" onClick={() => onAdd('short')} className="btn-ghost !px-3 !py-2 text-xs">إجابة قصيرة</button>
        <button type="button" onClick={() => onAdd('radio')} className="btn-ghost !px-3 !py-2 text-xs">اختيار من متعدد</button>
        {onAddSection && (
          <button type="button" onClick={onAddSection} className="btn-ghost !px-3 !py-2 text-xs"><Rows3 size={15} /> قسم جديد</button>
        )}
      </div>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-40 mt-2 grid w-[min(92vw,640px)] gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:grid-cols-3">
            {GROUPS.map((g) => (
              <div key={g.label}>
                <div className="mb-1.5 px-2 text-xs font-bold text-slate-400">{g.label}</div>
                {g.types.map((t) => {
                  const Icon = TYPES[t].icon;
                  return (
                    <button type="button" key={t} onClick={() => { onAdd(t); setOpen(false); }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-right text-sm font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-600">
                      <Icon size={16} className="shrink-0 text-slate-400" /> {TYPES[t].label}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function QuestionsTab({ draft, setDraft, title, setTitle }) {
  const schema = draft.schema;
  const sections = schema.sections;
  const [active, setActive] = useState(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const setSchema = (fn) => setDraft((d) => ({ ...d, schema: fn(d.schema) }));
  const setSections = (fn) => setSchema((s) => ({ ...s, sections: fn(s.sections) }));
  const setSection = (si, patch) => setSections((ss) => ss.map((s, i) => (i === si ? { ...s, ...patch } : s)));
  const setItems = (si, fn) => setSections((ss) => ss.map((s, i) => (i === si ? { ...s, items: fn(s.items) } : s)));

  function addItem(si, type, afterId) {
    const item = newItem(type);
    setItems(si, (items) => {
      const at = afterId ? items.findIndex((x) => x.id === afterId) + 1 : items.length;
      const next = [...items];
      next.splice(at || items.length, 0, item);
      return next;
    });
    setActive(item.id);
  }

  function addSection(afterSi) {
    const s = { id: newId(), title: '', description: '', next: 'auto', items: [] };
    setSections((ss) => { const n = [...ss]; n.splice(afterSi + 1, 0, s); return n; });
  }

  function removeSection(si) {
    const s = sections[si];
    if (sections.length === 1) return;
    if (s.items.length && !confirm(`حذف القسم ${si + 1} وكل ما فيه (${s.items.length} عنصر)؟`)) return;
    setSections((ss) => ss.filter((_, i) => i !== si).map((x) => (x.next === s.id ? { ...x, next: 'auto' } : x)));
  }

  function moveSection(si, d) {
    setSections((ss) => arrayMove(ss, si, si + d));
  }

  function duplicateSection(si) {
    const s = sections[si];
    setSections((ss) => {
      const n = [...ss];
      n.splice(si + 1, 0, { ...JSON.parse(JSON.stringify(s)), id: newId(), next: 'auto', items: s.items.map(cloneItem) });
      return n;
    });
  }

  function moveItemToSection(fromSi, itemId, toSi) {
    if (fromSi === toSi) return;
    const item = sections[fromSi].items.find((x) => x.id === itemId);
    setSections((ss) => ss.map((s, i) => {
      if (i === fromSi) return { ...s, items: s.items.filter((x) => x.id !== itemId) };
      if (i === toSi) return { ...s, items: [...s.items, item] };
      return s;
    }));
  }

  // وجهات الانتقال المتاحة من قسم معيّن
  const targets = (si) => [
    { id: 'auto', label: si < sections.length - 1 ? 'القسم التالي' : 'إرسال الاستبيان' },
    ...sections.map((s, i) => ({ id: s.id, label: `القسم ${i + 1}${s.title ? `: ${s.title.slice(0, 24)}` : ''}` })).filter((_, i) => i !== si),
    { id: 'submit', label: 'إرسال الاستبيان' },
  ];

  return (
    <div className="space-y-6">
      {/* عنوان الاستبيان ووصفه */}
      <div className="card border-t-4 border-t-brand-500 p-5 sm:p-6">
        <input className="w-full bg-transparent text-2xl font-extrabold text-slate-900 outline-none placeholder:text-slate-300"
          value={title} onChange={(e) => setTitle(e.target.value)} placeholder="عنوان الاستبيان" maxLength={200} />
        <div className="mt-3">
          <RichText value={schema.description} onChange={(description) => setSchema((s) => ({ ...s, description }))}
            placeholder="مقدمة الاستبيان: الهدف، المدة المتوقعة، أي تعليمات… (اختياري)" />
        </div>
      </div>

      {sections.map((sec, si) => (
        <section key={sec.id} className="space-y-3">
          {/* رأس القسم */}
          {sections.length > 1 && (
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between bg-brand-600 px-4 py-2 text-sm font-bold text-white">
                <span>القسم {si + 1} من {sections.length}</span>
                <div className="flex items-center gap-0.5">
                  <button type="button" title="لأعلى" disabled={si === 0} onClick={() => moveSection(si, -1)} className="rounded-md p-1 hover:bg-white/15 disabled:opacity-30"><ChevronUp size={17} /></button>
                  <button type="button" title="لأسفل" disabled={si === sections.length - 1} onClick={() => moveSection(si, 1)} className="rounded-md p-1 hover:bg-white/15 disabled:opacity-30"><ChevronDown size={17} /></button>
                  <button type="button" title="تكرار القسم" onClick={() => duplicateSection(si)} className="rounded-md p-1 hover:bg-white/15"><Copy size={16} /></button>
                  <button type="button" title="حذف القسم" onClick={() => removeSection(si)} className="rounded-md p-1 hover:bg-white/15"><Trash2 size={16} /></button>
                </div>
              </div>
              <div className="space-y-3 p-5">
                <input className="w-full bg-transparent text-lg font-bold outline-none placeholder:text-slate-300" placeholder="عنوان القسم (اختياري)"
                  value={sec.title} onChange={(e) => setSection(si, { title: e.target.value })} />
                <RichText value={sec.description} onChange={(description) => setSection(si, { description })} placeholder="وصف القسم (اختياري)" minimal />
              </div>
            </div>
          )}

          <DndContext sensors={sensors} collisionDetection={closestCenter}
            onDragEnd={({ active: a, over }) => {
              if (!over || a.id === over.id) return;
              setItems(si, (items) => arrayMove(items, items.findIndex((x) => x.id === a.id), items.findIndex((x) => x.id === over.id)));
            }}>
            <SortableContext items={sec.items.map((x) => x.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-3">
                {sec.items.map((item) => (
                  <ItemEditor key={item.id} item={item} active={active === item.id} onActivate={() => setActive(item.id)}
                    onChange={(next) => setItems(si, (items) => items.map((x) => (x.id === item.id ? next : x)))}
                    onDuplicate={() => {
                      const copy = cloneItem(item);
                      setItems(si, (items) => { const n = [...items]; n.splice(items.findIndex((x) => x.id === item.id) + 1, 0, copy); return n; });
                      setActive(copy.id);
                    }}
                    onDelete={() => { setItems(si, (items) => items.filter((x) => x.id !== item.id)); setActive(null); }}
                    sections={sections} sectionIndex={si}
                    onMoveToSection={(to) => moveItemToSection(si, item.id, to)}
                    jumpTargets={sections.length > 1 ? targets(si) : null} />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {!sec.items.length && (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">القسم فارغ، أضف له أسئلة</div>
          )}

          <AddMenu onAdd={(t) => addItem(si, t, sec.items.some((x) => x.id === active) ? active : null)} onAddSection={() => addSection(si)} />

          {sections.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <MoreHorizontal size={16} /> بعد القسم {si + 1}:
              <select className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-brand-500"
                value={sec.next || 'auto'} onChange={(e) => setSection(si, { next: e.target.value })}>
                {targets(si).map((t) => <option key={t.id} value={t.id}>{t.id === 'auto' ? `الافتراضي (${t.label})` : `الانتقال إلى ${t.label}`}</option>)}
              </select>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
