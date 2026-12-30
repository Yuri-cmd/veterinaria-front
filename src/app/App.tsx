import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { RouterProvider, createBrowserRouter } from 'react-router'
import { AdminPage } from '../features/admin'
import { AuditPage } from '../features/audit'
import { ForgotPasswordPage, LoginPage, ResetPasswordPage } from '../features/auth'
import { ClientsPage } from '../features/clients'
import { ClinicalPage } from '../features/clinical'
import { PrivacyPage } from '../features/privacy'
import { InboxPage } from '../features/inbox'
import { PatientsPage } from '../features/patients'
import { PlatformPage } from '../features/platform'
import { AdmissionPage } from '../features/admission'
import { AgendaPage } from '../features/scheduling'
import { SecurityPage } from '../features/security'
import { RequireAuth, RequirePermission } from '../shared/auth'
import { DocumentsPage } from '../features/documents'
import { ImportsPage } from '../features/imports'
import { PreventivePage } from '../features/preventive'
import { FollowUpsPage } from '../features/followups'
import { ForbiddenPage } from './ForbiddenPage'
import { HomePage } from './HomePage'
import { ModulePlaceholderPage } from './ModulePlaceholderPage'
import { NotFoundPage } from './NotFoundPage'
import { AppShell } from './layout/AppShell'
import { APP_MODULES } from './modules'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
})

// Pantallas ya construidas, por ruta. El resto de módulos muestra un aviso hasta su hito.
const SCREENS: Record<string, ReactNode> = {
  '/administracion': <AdminPage />,
  '/admision': <AdmissionPage />,
  '/agenda': <AgendaPage />,
  '/auditoria': <AuditPage />,
  '/bandeja': <InboxPage />,
  '/clientes': <ClientsPage />,
  '/documentos': <DocumentsPage />,
  '/historias': <ClinicalPage />,
  '/pacientes': <PatientsPage />,
  '/plataforma': <PlatformPage />,
  '/preventiva': <PreventivePage />,
  '/importar': <ImportsPage />,
  '/seguimientos': <FollowUpsPage />,
  '/privacidad': <PrivacyPage />,
}

// Cada módulo exige su permiso; mientras su pantalla no exista (H02+) muestra un aviso. Las rutas reales de cada
// feature reemplazan al aviso a medida que se construyen.
const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/olvide-contrasena', element: <ForgotPasswordPage /> },
  { path: '/restablecer-contrasena', element: <ResetPasswordPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/403', element: <ForbiddenPage /> },
          { path: '/seguridad', element: <SecurityPage /> },
          ...APP_MODULES.map((module) => ({
            element: <RequirePermission anyOf={module.anyOf} />,
            children: [{ path: module.path, element: SCREENS[module.path] ?? <ModulePlaceholderPage module={module} /> }],
          })),
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}
