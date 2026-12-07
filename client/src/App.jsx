import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { session } from './api.js';
import { PageLoading } from './ui.jsx';
import { RefreshCw } from 'lucide-react';
import { watchForUpdates } from './update.js';
import Login from './admin/Login.jsx';
import Layout from './admin/Layout.jsx';

const Dashboard = lazy(() => import('./admin/Dashboard.jsx'));
const ProgramEditor = lazy(() => import('./admin/ProgramEditor.jsx'));
const ProgramPage = lazy(() => import('./admin/ProgramPage.jsx'));
const Settings = lazy(() => import('./admin/Settings.jsx'));
const SurveyBuilder = lazy(() => import('./admin/builder/SurveyBuilder.jsx'));

export default function App() {
  const [authed, setAuthed] = useState(Boolean(session.get()));

  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    const onLogout = () => setAuthed(false);
    window.addEventListener('masarat:logout', onLogout);
    return () => window.removeEventListener('masarat:logout', onLogout);
  }, []);

  useEffect(() => watchForUpdates(() => setUpdateReady(true)), []);

  if (!authed) return <Login onLogin={() => setAuthed(true)} />;

  return (
    <>
    {updateReady && (
      <div className="fixed inset-x-0 top-0 z-[90] flex flex-wrap items-center justify-center gap-3 bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white shadow-lg">
        <RefreshCw size={16} /> فيه تحديث جديد للمنصة.
        <button onClick={() => window.location.reload()} className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-brand-700 hover:bg-brand-50">
          حدّث الحين
        </button>
      </div>
    )}
    <Layout onLogout={() => { session.clear(); setAuthed(false); }}>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/programs/new" element={<ProgramEditor />} />
          <Route path="/programs/:id" element={<ProgramPage />} />
          <Route path="/programs/:id/edit" element={<ProgramEditor />} />
          <Route path="/surveys/:id" element={<SurveyBuilder />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Layout>
    </>
  );
}
