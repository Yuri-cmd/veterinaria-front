import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockRoutes, respond } from '../../test/server'
import { makeSession } from '../../test/session'
import type { SessionUser } from '../../shared/auth'
import { AppShell } from './AppShell'

function renderShell(session: SessionUser) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<p>Contenido privado de la clínica</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  client.setQueryData(['session'], session)

  return client
}

const locked = (extra: Partial<SessionUser['security']> = {}) =>
  makeSession({ security: { pin_enabled: true, idle_lock_minutes: 15, locked: true, ...extra } })

afterEach(() => {
  vi.unstubAllGlobals()
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
})

describe('Bloqueo de pantalla', () => {
  it('con la sesión bloqueada no muestra nada de la aplicación', async () => {
    mockRoutes({})
    renderShell(locked())

    expect(await screen.findByRole('heading', { name: 'Pantalla bloqueada' })).toBeInTheDocument()
    expect(screen.queryByText('Contenido privado de la clínica')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).not.toBeInTheDocument()
  })

  it('se desbloquea con el PIN y vuelve el contenido', async () => {
    const { bodyOf } = mockRoutes({ 'POST /auth/unlock': () => respond(200, { data: { method: 'pin' } }) })
    renderShell(locked())
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('PIN'), '482915')
    await user.click(screen.getByRole('button', { name: 'Desbloquear' }))

    expect(await screen.findByText('Contenido privado de la clínica')).toBeInTheDocument()
    expect(bodyOf('POST /auth/unlock')).toEqual({ pin: '482915' })
  })

  it('un PIN incorrecto muestra el error del servidor y limpia el campo', async () => {
    mockRoutes({
      'POST /auth/unlock': () => respond(422, { title: 'Error', detail: 'PIN incorrecto.', errors: { pin: ['El PIN no es correcto.'] } }),
    })
    renderShell(locked())
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('PIN'), '000000')
    await user.click(screen.getByRole('button', { name: 'Desbloquear' }))

    expect(await screen.findByText('El PIN no es correcto.')).toBeInTheDocument()
    expect(screen.getByLabelText('PIN')).toHaveValue('')
    expect(screen.queryByText('Contenido privado de la clínica')).not.toBeInTheDocument()
  })

  it('tras demasiados intentos indica cuánto esperar', async () => {
    mockRoutes({
      'POST /auth/unlock': () => respond(429, { title: 'Demasiados intentos', detail: 'Espera.' }, { 'Retry-After': '900' }),
    })
    renderShell(locked())
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('PIN'), '000000')
    await user.click(screen.getByRole('button', { name: 'Desbloquear' }))

    expect(await screen.findByText('Demasiados intentos. Inténtalo de nuevo en 15 minutos.')).toBeInTheDocument()
  })

  it('sin PIN pide la contraseña; con PIN permite elegir la contraseña', async () => {
    const { bodyOf } = mockRoutes({ 'POST /auth/unlock': () => respond(200, { data: { method: 'password' } }) })
    renderShell(locked({ pin_enabled: false }))
    const user = userEvent.setup()

    expect(screen.queryByRole('button', { name: 'Usar mi contraseña' })).not.toBeInTheDocument()
    await user.type(await screen.findByLabelText('Contraseña'), 'secreto-123')
    await user.click(screen.getByRole('button', { name: 'Desbloquear' }))

    await screen.findByText('Contenido privado de la clínica')
    expect(bodyOf('POST /auth/unlock')).toEqual({ password: 'secreto-123' })
  })

  it('permite cambiar de la contraseña al PIN y al revés', async () => {
    mockRoutes({})
    renderShell(locked())
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Usar mi contraseña' }))
    expect(screen.getByLabelText('Contraseña')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Usar mi PIN' }))
    expect(screen.getByLabelText('PIN')).toBeInTheDocument()
  })

  it('"Cambiar de usuario" cierra la sesión', async () => {
    const { fetchMock } = mockRoutes({ 'POST /auth/logout': () => respond(204) })
    renderShell(locked())
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Cambiar de usuario' }))

    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/auth/logout'))).toBe(true))
  })

  it('el botón de la barra superior bloquea la pantalla', async () => {
    const { fetchMock } = mockRoutes({ 'POST /auth/lock': () => respond(204) })
    renderShell(makeSession())
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Bloquear pantalla' }))

    expect(await screen.findByRole('heading', { name: 'Pantalla bloqueada' })).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/auth/lock'))).toBe(true)
  })

  it('si el servidor responde 423 en cualquier petición, bloquea la pantalla', async () => {
    mockRoutes({})
    renderShell(makeSession())
    await screen.findByText('Contenido privado de la clínica')
    const { apiFetch } = await import('../../shared/api')
    vi.stubGlobal('fetch', vi.fn(async () => respond(423, { title: 'Sesión bloqueada', detail: 'Bloqueada.', code: 'session_locked' })))

    await expect(apiFetch('/branches')).rejects.toMatchObject({ status: 423, code: 'session_locked' })

    expect(await screen.findByRole('heading', { name: 'Pantalla bloqueada' })).toBeInTheDocument()
  })

  it('un 423 con otro código no bloquea la pantalla', async () => {
    mockRoutes({})
    renderShell(makeSession())
    await screen.findByText('Contenido privado de la clínica')
    const { apiFetch } = await import('../../shared/api')
    vi.stubGlobal('fetch', vi.fn(async () => respond(423, { title: 'Otro', detail: 'Otro.', code: 'otra_cosa' })))

    await expect(apiFetch('/branches')).rejects.toMatchObject({ status: 423 })

    expect(screen.queryByRole('heading', { name: 'Pantalla bloqueada' })).not.toBeInTheDocument()
  })
})
