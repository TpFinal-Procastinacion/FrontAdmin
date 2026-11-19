import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { AnalyticsProvider } from '../analytics/AnalyticsProvider';
import { AppLayout } from '../components/layout/AppLayout';
import { AdminsPage } from '../pages/AdminsPage';
import { ForbiddenPage } from '../pages/ForbiddenPage';
import { DashboardPage } from '../pages/DashboardPage';
import { LoginPage } from '../pages/LoginPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ProfilePage } from '../pages/ProfilePage';
import { RedirectIfAuthenticated } from '../routes/RedirectIfAuthenticated';
import { RequireRole } from '../routes/RequireRole';
import { RequireSession } from '../routes/RequireSession';
import { ROUTE_ROLES } from '../routes/routeRoles';

export const routes: RouteObject[] = [
  {
    path: '/login',
    element: (
      <RedirectIfAuthenticated>
        <LoginPage />
      </RedirectIfAuthenticated>
    ),
  },
  {
    element: <RequireSession />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <AnalyticsProvider><DashboardPage /></AnalyticsProvider> },
          { path: '/perfil', element: <ProfilePage /> },
          { path: '/acceso-denegado', element: <ForbiddenPage /> },
          {
            element: <RequireRole roles={ROUTE_ROLES['/administradores']} />,
            children: [{ path: '/administradores', element: <AdminsPage /> }],
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];

export const router = createBrowserRouter(routes);
