import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { api } from '../api.js';
import { Spinner, useToast } from '../ui.jsx';

export default function Settings() {
  const toast = useToast();
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (f.next !== f.confirm) return toast('كلمتا المرور الجديدتان غير متطابقتين.', 'error');
    setBusy(true);
    try {
      await api.post('/api/admin/password', { current: f.current, next: f.next });
      setF({ current: '', next: '', confirm: '' });
      toast('تم تغيير كلمة المرور');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const field = (key, label, auto) => (
    <label className="block">
      <span className="label">{label}</span>
      <input type="password" className="input" required minLength={key === 'current' ? 1 : 8} autoComplete={auto}
        value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} />
    </label>
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">الإعدادات</h1>
      <form onSubmit={submit} className="card max-w-md space-y-4 p-6">
        <h2 className="flex items-center gap-2 font-bold text-slate-900"><KeyRound size={18} className="text-brand-500" /> كلمة مرور المنظمين</h2>
        <p className="text-sm text-slate-500">كلمة مرور وحدة مشتركة لفريق التنظيم. تنحفظ مشفّرة في قاعدة البيانات.</p>
        {field('current', 'كلمة المرور الحالية', 'current-password')}
        {field('next', 'كلمة المرور الجديدة (8 أحرف على الأقل)', 'new-password')}
        {field('confirm', 'تأكيد كلمة المرور الجديدة', 'new-password')}
        <button className="btn-primary" disabled={busy}>{busy && <Spinner />} حفظ</button>
      </form>
    </div>
  );
}
