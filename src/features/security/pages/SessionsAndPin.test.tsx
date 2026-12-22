import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockRoutes, respond } from '../../../test/server'
import { makeSession } from '../../../test/session'
import { SecurityPage } from './SecurityPage'

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SecurityPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  client.setQueryData(['session'], makeSession())
}

const MFA_OFF = { data: { enabled: false, required: false, enabled_at: null, recovery_codes_remaining: null } }
const SESSIONS = {
  data: [
    { id: 'S-ACTUAL', current: true, device: 'Chrome en Windows', ip: '127.0.0.1', started_at: '2026-12-21T14:00:00+00:00', last_seen_at: '2026-12-21T15:30:00+00:00' },
    { id: 'S-CELULAR', current: false, device: 'Safari en iPhone', ip: '190.12.4.7', started_at: '2026-12-20T14:00:00+00:00', last_seen_at: '2026-12-21T09:15:00+00:00' },
  ],
}
const PIN_OFF = { data: { enabled: false, set_at: null } }
const PIN_ON = { data: { enabled: true, set_at: '2026-12-20T15:00:00+00:00' } }

afterEach(() => {
  vi.unstubAllGlobals()
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
})

describe('Sesiones activas', () => {
  it('lista los dispositivos y marca el actual', async () => {
    mockRoutes({ 'GET /auth/mfa': () => respond(200, MFA_OFF), 'GET /auth/sessions': () => respond(200, SESSIONS), 'GET /auth/pin': () => respond(200, PIN_OFF) })
    renderPage()

    expect(await screen.findByText('Safari en iPhone')).toBeInTheDocument()
    const actual = screen.getByText('Chrome en Windows').closest('li') as HTMLElement
    expect(within(actual).getByText('Este dispositivo')).toBeInTheDocument()
    expect(within(actual).queryByRole('button')).not.toBeInTheDocument()
  })

  it('cierra la sesión de otro dispositivo pidiendo la contraseña', async () => {
    let revoked = false
    const { bodyOf } = mockRoutes({
      'GET /auth/mfa': () => respond(200, MFA_OFF),
      'GET /auth/pin': () => respond(200, PIN_OFF),
      'GET /auth/sessions': () => respond(200, revoked ? { data: [SESSIONS.data[0]] } : SESSIONS),
      'POST /auth/sessions/S-CELULAR/revoke': () => {
        revoked = true
        return respond(204)
      },
    })
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Cerrar la sesión de Safari en iPhone' }))
    const form = screen.getByRole('form', { name: 'Cerrar la sesión de Safari en iPhone' })
    await user.type(within(form).getByLabelText('Confirma con tu contraseña'), 'secreto-123')
    await user.click(within(form).getByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByText('La sesión se cerró.')).toBeInTheDocument()
    expect(bodyOf('POST /auth/sessions/S-CELULAR/revoke')).toEqual({ password: 'secreto-123' })
    await waitFor(() => expect(screen.queryByText('Safari en iPhone')).not.toBeInTheDocument())
  })

  it('una contraseña incorrecta muestra el error y no cierra nada', async () => {
    mockRoutes({
      'GET /auth/mfa': () => respond(200, MFA_OFF),
      'GET /auth/pin': () => respond(200, PIN_OFF),
      'GET /auth/sessions': () => respond(200, SESSIONS),
      'POST /auth/sessions/S-CELULAR/revoke': () =>
        respond(422, { title: 'Error', detail: 'x', errors: { password: ['La contraseña no es correcta.'] } }),
    })
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Cerrar la sesión de Safari en iPhone' }))
    const form = screen.getByRole('form', { name: 'Cerrar la sesión de Safari en iPhone' })
    await user.type(within(form).getByLabelText('Confirma con tu contraseña'), 'mala')
    await user.click(within(form).getByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByText('La contraseña no es correcta.')).toBeInTheDocument()
    expect(screen.getByText('Safari en iPhone')).toBeInTheDocument()
  })

  it('cierra las demás sesiones e informa cuántas', async () => {
    const { bodyOf } = mockRoutes({
      'GET /auth/mfa': () => respond(200, MFA_OFF),
      'GET /auth/pin': () => respond(200, PIN_OFF),
      'GET /auth/sessions': () => respond(200, SESSIONS),
      'POST /auth/sessions/revoke-others': () => respond(200, { data: { revoked: 1 } }),
    })
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Cerrar las demás sesiones' }))
    const form = screen.getByRole('form', { name: 'Cerrar las demás sesiones' })
    await user.type(within(form).getByLabelText('Confirma con tu contraseña'), 'secreto-123')
    await user.click(within(form).getByRole('button', { name: 'Cerrar las demás' }))

    expect(await screen.findByText('Se cerró 1 sesión.')).toBeInTheDocument()
    expect(bodyOf('POST /auth/sessions/revoke-others')).toEqual({ password: 'secreto-123' })
  })

  it('si solo hay esta sesión no ofrece cerrar las demás', async () => {
    mockRoutes({ 'GET /auth/mfa': () => respond(200, MFA_OFF), 'GET /auth/pin': () => respond(200, PIN_OFF), 'GET /auth/sessions': () => respond(200, { data: [SESSIONS.data[0]] }) })
    renderPage()

    expect(await screen.findByText('No hay otras sesiones abiertas.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cerrar las demás sesiones' })).not.toBeInTheDocument()
  })
})

describe('PIN de desbloqueo', () => {
  it('configura el PIN con la contraseña y lo repite', async () => {
    const { bodyOf } = mockRoutes({
      'GET /auth/mfa': () => respond(200, MFA_OFF),
      'GET /auth/sessions': () => respond(200, SESSIONS),
      'GET /auth/pin': () => respond(200, PIN_OFF),
      'POST /auth/pin': () => respond(200, PIN_ON),
    })
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Configurar PIN' }))
    const form = screen.getByRole('form', { name: 'Configurar PIN' })
    await user.type(within(form).getByLabelText('Contraseña'), 'secreto-123')
    await user.type(within(form).getByLabelText('PIN nuevo (6 números)'), '482915')
    await user.type(within(form).getByLabelText('Repite el PIN'), '482915')
    await user.click(within(form).getByRole('button', { name: 'Guardar PIN' }))

    expect(await screen.findByText('El PIN quedó guardado.')).toBeInTheDocument()
    expect(bodyOf('POST /auth/pin')).toEqual({ password: 'secreto-123', pin: '482915', pin_confirmation: '482915' })
  })

  it('valida en el navegador un PIN que no son 6 números y que no coincide', async () => {
    const { fetchMock } = mockRoutes({
      'GET /auth/mfa': () => respond(200, MFA_OFF),
      'GET /auth/sessions': () => respond(200, SESSIONS),
      'GET /auth/pin': () => respond(200, PIN_OFF),
    })
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Configurar PIN' }))
    const form = screen.getByRole('form', { name: 'Configurar PIN' })
    await user.type(within(form).getByLabelText('Contraseña'), 'secreto-123')
    await user.type(within(form).getByLabelText('PIN nuevo (6 números)'), '12')
    await user.type(within(form).getByLabelText('Repite el PIN'), '34')
    await user.click(within(form).getByRole('button', { name: 'Guardar PIN' }))

    expect(await within(form).findByText('El PIN son 6 números.')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST' && String(init.body).includes('pin_confirmation'))).toBe(false)
  })

  it('muestra el rechazo del servidor a un PIN débil', async () => {
    mockRoutes({
      'GET /auth/mfa': () => respond(200, MFA_OFF),
      'GET /auth/sessions': () => respond(200, SESSIONS),
      'GET /auth/pin': () => respond(200, PIN_OFF),
      'POST /auth/pin': () => respond(422, { title: 'Error', detail: 'x', errors: { pin: ['Elige un PIN menos obvio.'] } }),
    })
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Configurar PIN' }))
    const form = screen.getByRole('form', { name: 'Configurar PIN' })
    await user.type(within(form).getByLabelText('Contraseña'), 'secreto-123')
    await user.type(within(form).getByLabelText('PIN nuevo (6 números)'), '123456')
    await user.type(within(form).getByLabelText('Repite el PIN'), '123456')
    await user.click(within(form).getByRole('button', { name: 'Guardar PIN' }))

    expect(await screen.findByText('Elige un PIN menos obvio.')).toBeInTheDocument()
  })

  it('con PIN ofrece cambiarlo o quitarlo, y quitarlo pide la contraseña', async () => {
    const { bodyOf } = mockRoutes({
      'GET /auth/mfa': () => respond(200, MFA_OFF),
      'GET /auth/sessions': () => respond(200, SESSIONS),
      'GET /auth/pin': () => respond(200, PIN_ON),
      'POST /auth/pin/remove': () => respond(204),
    })
    renderPage()
    const user = userEvent.setup()

    expect(await screen.findByText('Configurado')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cambiar PIN' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Quitar PIN' }))
    const form = screen.getByRole('form', { name: 'Quitar PIN' })
    await user.type(within(form).getByLabelText('Confirma con tu contraseña'), 'secreto-123')
    await user.click(within(form).getByRole('button', { name: 'Quitar PIN' }))

    expect(await screen.findByText('Quitamos tu PIN.')).toBeInTheDocument()
    expect(bodyOf('POST /auth/pin/remove')).toEqual({ password: 'secreto-123' })
  })
})
