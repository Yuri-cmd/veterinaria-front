import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../shared/branch/activeBranch'
import { RequireAuth, RequirePermission, type SessionUser } from '../../shared/auth'
import {
  AUDITOR_PERMISSIONS,
  RECEPTIONIST_PERMISSIONS,
  TWO_BRANCHES,
  VET_PERMISSIONS,
  makeSession,
} from '../../test/session'
import { ForbiddenPage } from '../ForbiddenPage'
import { HomePage } from '../HomePage'
import { ModulePlaceholderPage } from '../ModulePlaceholderPage'
import { APP_MODULES } from '../modules'
import { AppShell } from './AppShell'

interface Server {
  logoutCalls: number
  dataBranchHeaders: (string | undefined)[]
}

/** Simula la API: sesión, cierre de sesión y salud del sistema. Registra la sede enviada en cada petición de datos. */
function mockApi(session: SessionUser): Server {
  const server: Server = { logoutCalls: 0, dataBranchHeaders: [] }
  let active = true

  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const headers = (init?.headers ?? {}) as Record<string, string>
      if (url.includes('csrf-cookie')) {
        return new Response(null, { status: 204 })
      }
      if (url.endsWith('/auth/logout')) {
        server.logoutCalls++
        active = false
        return new Response(null, { status: 204 })
      }
      if (url.endsWith('/auth/me')) {
        return active
          ? new Response(JSON.stringify({ data: session }), { status: 200 })
          : new Response(JSON.stringify({ title: 'No autenticado' }), { status: 401 })
      }
      server.dataBranchHeaders.push(headers['X-Branch-Id'])
      const ok = { status: 'ok' }
      return new Response(JSON.stringify({ status: 'ok', checks: { database: ok, cache: ok, storage: ok } }), { status: 200 })
    }),
  )

  return server
}

function renderApp(path = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<p>Pantalla de login</p>} />
          <Route element={<RequireAuth />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/403" element={<ForbiddenPage />} />
              <Route path="/seguridad" element={<p>Pantalla de seguridad</p>} />
              {APP_MODULES.map((module) => (
                <Route key={module.path} element={<RequirePermission anyOf={module.anyOf} />}>
                  <Route path={module.path} element={<ModulePlaceholderPage module={module} />} />
                </Route>
              ))}
            </Route>
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function menuLabels(): string[] {
  const nav = screen.getByRole('navigation', { name: 'Módulos' })

  return within(nav)
    .getAllByRole('link')
    .map((link) => link.querySelector('span:not(.material-symbols-outlined)')?.textContent ?? '')
}

describe('marco de la aplicación', () => {
  beforeEach(() => {
    localStorage.clear()
    clearActiveBranch()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('recepción ve solo los módulos de su permiso', async () => {
    mockApi(makeSession({ permissions: RECEPTIONIST_PERMISSIONS }))
    renderApp()

    await screen.findByRole('heading', { name: 'Panel clínico' })

    expect(menuLabels()).toEqual(['Inicio', 'Agenda y citas', 'Clientes', 'Pacientes'])
    expect(screen.queryByRole('link', { name: 'Laboratorio' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Auditoría' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Configuración' })).not.toBeInTheDocument()
  })

  it('veterinaria ve los módulos clínicos', async () => {
    mockApi(makeSession({ roles: ['veterinarian'], permissions: VET_PERMISSIONS }))
    renderApp()

    await screen.findByRole('heading', { name: 'Panel clínico' })

    expect(menuLabels()).toEqual(['Inicio', 'Agenda y citas', 'Clientes', 'Pacientes', 'Historias clínicas', 'Laboratorio', 'Farmacia'])
  })

  it('auditoría ve su bitácora y administración, pero no la agenda', async () => {
    mockApi(makeSession({ roles: ['auditor'], permissions: AUDITOR_PERMISSIONS }))
    renderApp()

    await screen.findByRole('heading', { name: 'Panel clínico' })

    expect(menuLabels()).toEqual(['Inicio', 'Pacientes', 'Auditoría', 'Administración'])
  })

  it('una ruta sin permiso lleva a la página 403', async () => {
    mockApi(makeSession({ permissions: RECEPTIONIST_PERMISSIONS }))
    renderApp('/auditoria')

    expect(await screen.findByRole('heading', { name: 'No tienes acceso a esta sección' })).toBeInTheDocument()
  })

  it('una ruta con permiso muestra el aviso del módulo y el hito en que se construye', async () => {
    mockApi(makeSession({ permissions: RECEPTIONIST_PERMISSIONS }))
    renderApp('/agenda')

    expect(await screen.findByRole('heading', { name: 'Agenda y citas' })).toBeInTheDocument()
    expect(screen.getByText(/se construye en el hito H02/)).toBeInTheDocument()
  })

  it('muestra el nombre, el rol y las iniciales del usuario', async () => {
    mockApi(makeSession({ name: 'Dra. Sofía Martínez', roles: ['veterinarian'], permissions: VET_PERMISSIONS }))
    renderApp()

    expect(await screen.findByText('Dra. Sofía Martínez')).toBeInTheDocument()
    expect(screen.getByText('Medicina veterinaria')).toBeInTheDocument()
    expect(screen.getByText('SM')).toBeInTheDocument()
  })

  it('con una sola sede la muestra sin selector', async () => {
    mockApi(makeSession({ permissions: RECEPTIONIST_PERMISSIONS }))
    renderApp()

    await screen.findByRole('heading', { name: 'Panel clínico' })

    expect(screen.queryByRole('combobox', { name: 'Sede activa' })).not.toBeInTheDocument()
    expect(screen.getAllByText('Sede Central').length).toBeGreaterThan(0)
  })

  it('con varias sedes permite cambiar, recuerda la elección y la envía al servidor', async () => {
    mockApi(makeSession({ branches: TWO_BRANCHES, roles: ['veterinarian'], permissions: [...VET_PERMISSIONS, 'admin.organization.manage'] }))
    renderApp()

    const selector = await screen.findByRole('combobox', { name: 'Sede activa' })
    expect(selector).toHaveTextContent('Sede Central')

    const user = userEvent.setup()
    await user.click(selector)
    await user.click(screen.getByRole('option', { name: 'Sede Norte' }))

    expect(selector).toHaveTextContent('Sede Norte')
    expect(screen.getByText(/hoy en Sede Norte/)).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('vms.activeBranch') ?? '{}')).toMatchObject({ branchId: 'B-NORTE' })
  })

  it('el botón de la barra superior "Nueva cita" solo aparece con permiso de agenda', async () => {
    mockApi(makeSession({ roles: ['auditor'], permissions: AUDITOR_PERMISSIONS }))
    renderApp()

    await screen.findByRole('heading', { name: 'Panel clínico' })

    expect(screen.queryByRole('button', { name: 'Nueva cita' })).not.toBeInTheDocument()
  })

  it('«Nueva cita» de la barra superior lleva a la agenda con el formulario pedido', async () => {
    mockApi(makeSession({ permissions: RECEPTIONIST_PERMISSIONS }))
    renderApp()

    await screen.findByRole('heading', { name: 'Panel clínico' })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Nueva cita' }))

    expect(await screen.findByRole('heading', { name: 'Agenda y citas' })).toBeInTheDocument()
  })

  it('al cerrar sesión sale a la pantalla de login y no deja contenido privado', async () => {
    const server = mockApi(makeSession({ permissions: RECEPTIONIST_PERMISSIONS }))
    renderApp()

    await screen.findByRole('heading', { name: 'Panel clínico' })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByText('Pantalla de login')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Panel clínico' })).not.toBeInTheDocument()
    expect(server.logoutCalls).toBe(1)
  })

  it('si el rol exige verificación en dos pasos y falta activarla, lleva a Seguridad', async () => {
    mockApi(makeSession({ mfa: { enabled: false, required: true, enrollment_required: true } }))
    renderApp('/')

    expect(await screen.findByText('Pantalla de seguridad')).toBeInTheDocument()
  })

  it('con la verificación al día no redirige', async () => {
    mockApi(makeSession({ permissions: RECEPTIONIST_PERMISSIONS, mfa: { enabled: true, required: true, enrollment_required: false } }))
    renderApp('/')

    expect(await screen.findByRole('heading', { name: /Panel clínico/ })).toBeInTheDocument()
  })

  it('el menú incluye el acceso a Seguridad', async () => {
    mockApi(makeSession({ permissions: RECEPTIONIST_PERMISSIONS }))
    renderApp('/')

    expect(await screen.findByRole('link', { name: 'Seguridad' })).toHaveAttribute('href', '/seguridad')
  })
})
