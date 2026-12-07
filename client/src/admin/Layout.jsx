import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { LayoutDashboard, Settings, LogOut, Menu, X } from 'lucide-react';

const NAV = [
  { to: '/', label: 'البرامج والاستبيانات', icon: LayoutDashboard, end: true },
  { to: '/settings', label: 'الإعدادات', icon: Settings },
];

export default function Layout({ children, onLogout }) {
  const [open, setOpen] = useState(false);

  const nav = (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition
             ${isActive ? 'bg-brand-50 text-brand-600' : 'text-slate-600 hover:bg-slate-100'}`}>
          <Icon size={19} /> {label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* الشريط الجانبي */}
      <aside className={`fixed inset-y-0 right-0 z-40 w-64 transform border-l border-slate-200 bg-white p-4 transition
        lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${open ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="mb-8 flex items-center justify-between px-2 pt-2">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/logo.png" alt="" className="h-9 object-contain" />
            <div className="leading-tight">
              <div className="text-sm font-extrabold text-slate-900">منصة الاستبيانات</div>
              <div className="text-[11px] text-slate-400">جمعية مسارات الشبابية</div>
            </div>
          </Link>
          <button className="lg:hidden" onClick={() => setOpen(false)}><X size={20} /></button>
        </div>
        {nav}
        <button onClick={onLogout}
          className="absolute bottom-4 left-4 right-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 hover:bg-red-50 hover:text-red-600">
          <LogOut size={19} /> تسجيل الخروج
        </button>
      </aside>
      {open && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)} />}

      {/* المحتوى */}
      <div className="min-w-0 flex-1">
        <header className="flex h-14 items-center border-b border-slate-200 bg-white px-4 lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded-lg p-1.5 hover:bg-slate-100"><Menu size={22} /></button>
          <span className="mr-3 text-sm font-bold">منصة الاستبيانات</span>
        </header>
        <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
