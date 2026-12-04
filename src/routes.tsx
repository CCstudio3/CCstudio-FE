import { createBrowserRouter, Navigate } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';
import ProgramSelectPage from '@/pages/ProgramSelectPage';
import MainPage from '@/pages/MainPage';
import BlueprintPage from '@/pages/BlueprintPage';
import DownloadPage from '@/pages/DownloadPage';
import { ROUTES } from '@/paths';

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: ROUTES.programSelect, element: <ProgramSelectPage /> },
      { path: ROUTES.main, element: <MainPage /> },
      { path: ROUTES.blueprint, element: <BlueprintPage /> },
      { path: ROUTES.download, element: <DownloadPage /> },
      { path: '*', element: <Navigate to={ROUTES.programSelect} replace /> },
    ],
  },
]);
