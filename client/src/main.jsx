import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ToastProvider, PageLoading } from './ui.jsx';
import './styles.css';
import './update.js';

// الاستبيانات العامة (/f/...) تحمّل كودها فقط، بدون كود لوحة المنظمين
const isPublicForm = window.location.pathname.startsWith('/f/');
const App = lazy(() => import('./App.jsx'));
const PublicForm = lazy(() => import('./public/PublicForm.jsx'));

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<PageLoading />}>
      {isPublicForm ? <PublicForm /> : (
        <BrowserRouter>
          <ToastProvider>
            <App />
          </ToastProvider>
        </BrowserRouter>
      )}
    </Suspense>
  </StrictMode>
);
