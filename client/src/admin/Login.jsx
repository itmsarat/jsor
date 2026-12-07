import { useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { api, session } from '../api.js';
import { Spinner } from '../ui.jsx';

export default function Login({ onLogin }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { token } = await api.post('/api/admin/login', { password });
      session.set(token);
      onLogin();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-700 via-brand-500 to-brand-700 p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-5 border-t-4 border-t-brand-mint p-8 text-center">
        <img src="/masarat-logo.png" alt="جمعية مسارات الشبابية" className="mx-auto h-28 object-contain" />
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">منصة الاستبيانات</h1>
          <p className="mt-1 text-sm text-slate-500">دخول المنظمين</p>
        </div>
        <div className="relative">
          <LockKeyhole size={18} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="password"
            className="input pr-10 text-center"
            placeholder="كلمة المرور"
            autoComplete="current-password"
            autoFocus
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>
          {busy && <Spinner />} دخول
        </button>
      </form>
    </div>
  );
}
