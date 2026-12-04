import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { router } from '@/routes';
import './index.css';

// VITE_USE_MOCK=true 일 때만 axios 어댑터를 가짜 서버로 갈아끼운다.
async function mount() {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const { installMockAdapter } = await import('@/mocks/install');
    installMockAdapter();
  }
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <RouterProvider router={router} />
    </React.StrictMode>,
  );
}
void mount();
