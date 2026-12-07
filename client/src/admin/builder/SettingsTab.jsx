// تبويب الإعدادات: مواعيد الاستقبال، الحدود، رسالة الشكر
import { CalendarRange, ShieldCheck, PartyPopper, Eye } from 'lucide-react';
import RichText from './RichText.jsx';
import { Toggle } from './ItemEditor.jsx';

// تحويل بين ISO ووقت الجهاز المحلي لحقل datetime-local
const toLocal = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocal = (v) => (v ? new Date(v).toISOString() : null);

function Section({ icon: Icon, title, children }) {
  return (
    <section className="card space-y-4 p-6">
      <h2 className="flex items-center gap-2 font-bold text-slate-900"><Icon size={18} className="text-brand-500" /> {title}</h2>
      {children}
    </section>
  );
}

export default function SettingsTab({ draft, setDraft }) {
  const s = draft.settings;
  const set = (patch) => setDraft((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  const emailItems = draft.schema.sections.flatMap((sec) => sec.items).filter((i) => i.type === 'email');

  return (
    <div className="space-y-6">
      <Section icon={CalendarRange} title="فترة الاستقبال">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">يبدأ الاستقبال (اختياري)</span>
            <input type="datetime-local" className="input" value={toLocal(s.openAt)} onChange={(e) => set({ openAt: fromLocal(e.target.value) })} />
          </label>
          <label className="block">
            <span className="label">يتوقف الاستقبال (اختياري)</span>
            <input type="datetime-local" className="input" value={toLocal(s.closeAt)} onChange={(e) => set({ closeAt: fromLocal(e.target.value) })} />
          </label>
          <label className="block">
            <span className="label">الحد الأقصى لعدد الإجابات (اختياري)</span>
            <input type="number" min={1} className="input" dir="ltr" value={s.maxResponses ?? ''} placeholder="بدون حد"
              onChange={(e) => set({ maxResponses: e.target.value ? Number(e.target.value) : null })} />
          </label>
          <label className="block">
            <span className="label">رسالة تظهر لما يكون الاستبيان مغلق</span>
            <input className="input" maxLength={500} value={s.closedMessage || ''} placeholder="هذا الاستبيان لا يستقبل إجابات حالياً."
              onChange={(e) => set({ closedMessage: e.target.value })} />
          </label>
        </div>
      </Section>

      <Section icon={ShieldCheck} title="القيود">
        <Toggle label="إجابة وحدة فقط لكل بريد إلكتروني" checked={Boolean(s.onePerEmail)} onChange={(onePerEmail) => set({ onePerEmail })} />
        {emailItems.length === 0 ? (
          <p className="text-xs text-slate-500">لتفعيل هذا الخيار، أضف سؤال من نوع «بريد إلكتروني» في الاستبيان.</p>
        ) : emailItems.length > 1 && (
          <label className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            سؤال البريد المعتمد:
            <select className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm" value={s.emailItem || emailItems[0].id}
              onChange={(e) => set({ emailItem: e.target.value })}>
              {emailItems.map((i) => <option key={i.id} value={i.id}>{i.title || 'سؤال بدون عنوان'}</option>)}
            </select>
          </label>
        )}
      </Section>

      <Section icon={Eye} title="العرض">
        <div className="flex flex-col gap-3">
          <Toggle label="شريط التقدّم (للاستبيانات متعددة الأقسام)" checked={s.showProgress !== false} onChange={(showProgress) => set({ showProgress })} />
          <Toggle label="إظهار رقم الإجابة للمجيب بعد الإرسال" checked={s.showNumber !== false} onChange={(showNumber) => set({ showNumber })} />
        </div>
        <label className="block max-w-xs">
          <span className="label">نص زر الإرسال</span>
          <input className="input" maxLength={40} value={s.submitLabel || ''} placeholder="إرسال" onChange={(e) => set({ submitLabel: e.target.value })} />
        </label>
      </Section>

      <Section icon={PartyPopper} title="بعد الإرسال">
        <div>
          <span className="label">رسالة الشكر</span>
          <RichText value={s.confirmMessage} onChange={(confirmMessage) => set({ confirmMessage })} placeholder="شكراً لك على وقتك ومشاركتك." />
        </div>
        <label className="block">
          <span className="label">تحويل المجيب لرابط بعد الإرسال (اختياري)</span>
          <input className="input" dir="ltr" value={s.redirectUrl || ''} placeholder="https://"
            onChange={(e) => set({ redirectUrl: e.target.value })} />
          {s.redirectUrl && !/^https:\/\//.test(s.redirectUrl) && <span className="mt-1 block text-xs text-red-600">لازم يبدأ الرابط بـ https://</span>}
        </label>
        <p className="text-xs text-slate-500">رسالة التأكيد على الإيميل لكل استبيان جاية في الدفعة القادمة.</p>
      </Section>
    </div>
  );
}
