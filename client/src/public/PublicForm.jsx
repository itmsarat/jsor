// صفحة الاستبيان العامة: /f/<slug>
import { useEffect, useState } from 'react';
import { Loader2, SearchX } from 'lucide-react';
import FormRenderer from '../form/FormRenderer.jsx';

const slug = decodeURIComponent(window.location.pathname.split('/')[2] || '');
const embed = new URLSearchParams(window.location.search).has('embed');

export default function PublicForm() {
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/forms/${encodeURIComponent(slug)}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || 'تعذر تحميل الاستبيان.');
        setForm(d);
        document.title = `${d.title} • ${d.program?.name || ''}`;
      })
      .catch((e) => setError(e.message));
  }, []);

  async function submit(answers, meta) {
    let r;
    try {
      r = await fetch(`/api/forms/${encodeURIComponent(slug)}/responses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers, ...meta, embed }),
      });
    } catch {
      throw new Error('تعذر الاتصال. تحقق من الإنترنت وحاول مرة أخرى.');
    }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error || 'تعذر الإرسال، حاول مرة أخرى.'), { errors: d.errors });
    return d;
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center text-slate-500">
        <SearchX size={48} className="text-slate-300" />
        <p className="font-bold text-slate-700">{error}</p>
        <p className="text-sm">تأكد من الرابط، أو تواصل مع الجهة اللي أرسلت لك الاستبيان.</p>
      </div>
    );
  }
  if (!form) {
    return <div className="flex min-h-screen items-center justify-center text-slate-400"><Loader2 className="animate-spin" size={32} /></div>;
  }
  return <FormRenderer form={form} onSubmit={submit} />;
}
