import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { uploadImageFile } from '../api.js';
import { Spinner, useToast } from '../ui.jsx';

export default function ImageUpload({ value, onChange, folder, label, hint, aspect = 'h-28' }) {
  const ref = useRef();
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadImageFile(file, folder));
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {label && <span className="label">{label}</span>}
      <div className={`relative flex ${aspect} items-center justify-center overflow-hidden rounded-xl border-2 border-dashed
        border-slate-200 bg-slate-50 transition hover:border-brand-500`}>
        {value ? (
          <>
            <img src={value} alt="" className="max-h-full max-w-full object-contain p-2" />
            <div className="absolute left-2 top-2 flex gap-1">
              <button type="button" onClick={() => ref.current.click()} className="rounded-lg bg-white/90 p-1.5 text-slate-600 shadow hover:text-brand-600" title="تغيير">
                <ImagePlus size={16} />
              </button>
              <button type="button" onClick={() => onChange(null)} className="rounded-lg bg-white/90 p-1.5 text-slate-600 shadow hover:text-red-600" title="حذف">
                <Trash2 size={16} />
              </button>
            </div>
          </>
        ) : (
          <button type="button" onClick={() => ref.current.click()} disabled={busy}
            className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-sm text-slate-500">
            {busy ? <Spinner /> : <ImagePlus size={22} />}
            {busy ? 'جاري الرفع…' : 'اضغط لرفع صورة'}
          </button>
        )}
        {busy && value && <div className="absolute inset-0 flex items-center justify-center bg-white/70"><Spinner /></div>}
      </div>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" hidden onChange={pick} />
    </div>
  );
}
