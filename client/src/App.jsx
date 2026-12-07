import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { session } from './api.js';
import { PageLoading } from './ui.jsx';
import Login from './admin/Login.jsx';
import Layout from './admin/Layout.jsx';

const Dashboard = lazy(() => import('./admin/Dashboard.jsx'));
const ProgramEditor = lazy(() => import('./admin/ProgramEditor.jsx'));
const ProgramPage = lazy(() => import('./admin/ProgramPage.jsx'));
const Settings = lazy(() => import('./admin/Settings.jsx'));
const SurveyBuilder = lazy(() => import('./admin/builder/SurveyBuilder.jsx'));

export default function App() {
  const [authed, setAuthed] = useState(Boolean(session.get()));

  useEffect(() => {
    const onLogout = () => setAuthed(false);
    window.addEventListener('masarat:logout', onLogout);
    return () => window.removeEventListener('masarat:logout', onLogout);
  }, []);

  if (!authed) return <Login onLogin={() => setAuthed(true)} />;

  return (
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
  );
}
