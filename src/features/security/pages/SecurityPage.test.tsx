import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeSession } from '../../../test/session'
import { mockRoutes, respond } from '../../../test/server'
import { SecurityPage } from './SecurityPage'

function renderPage(session = makeSession()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SecurityPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  client.setQueryData(['session'], session)
}

const DISABLED = { data: { enabled: false, required: false, enabled_at: null, recovery_codes_remaining: null } }
const ENABLED = { data: { enabled: true, required: false, enabled_at: '2026-12-20T15:00:00+00:00', recovery_codes_remaining: 8 } }

/** La página también carga sesiones activas y PIN: aquí se simulan vacíos para probar solo la verificación en dos pasos. */
const OTHER_PANELS = {
  'GET /auth/sessions': () => respond(200, { data: [] }),
  'GET /auth/pin': () => respond(200, { data: { enabled: false, set_at: null } }),
}

afterEach(() => {
  vi.unstubAllGlobals()
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
})

describe('SecurityPage', () => {
  it('sin MFA ofrece activarla pidiendo primero la contraseña', async () => {
    mockRoutes({
      ...OTHER_PANELS, 'GET /auth/mfa': () => respond(200, DISABLED) })
    renderPage()

    expect(await screen.findByRole('form', { name: 'Activar verificación en dos pasos' })).toBeInTheDocument()
  })

  it('recorre el alta: contraseña, QR y clave, código y códigos de recuperación', async () => {
    const { bodyOf } = mockRoutes({
      ...OTHER_PANELS,
      'GET /auth/mfa': () => respond(200, DISABLED),
      'POST /auth/mfa/setup': () =>
        respond(200, { data: { secret: 'JBSWY3DPEHPK3PXP', otpauth_uri: 'otpauth://totp/VMS:ana@clinica.test?secret=JBSWY3DPEHPK3PXP' } }),
      'POST /auth/mfa/confirm': () => respond(200, { data: { recovery_codes: ['aaaaa-11111', 'bbbbb-22222'] } }),
    })
    renderPage()
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Contraseña'), 'secreto-123')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(await screen.findByText('JBSWY3DPEHPK3PXP')).toBeInTheDocument()
    expect(await screen.findByRole('img', { name: /Código QR/ })).toBeInTheDocument()
    expect(bodyOf('POST /auth/mfa/setup')).toEqual({ password: 'secreto-123' })

    await user.type(screen.getByLabelText('Código de 6 dígitos'), '123456')
    await user.click(screen.getByRole('button', { name: 'Activar' }))

    expect(await screen.findByText('aaaaa-11111')).toBeInTheDocument()
    expect(bodyOf('POST /auth/mfa/confirm')).toEqual({ code: '123456' })
  })

  it('no deja continuar con los códigos hasta confirmar que se guardaron', async () => {
    mockRoutes({
      ...OTHER_PANELS,
      'GET /auth/mfa': () => respond(200, DISABLED),
      'POST /auth/mfa/setup': () => respond(200, { data: { secret: 'S', otpauth_uri: 'otpauth://totp/x?secret=S' } }),
      'POST /auth/mfa/confirm': () => respond(200, { data: { recovery_codes: ['aaaaa-11111'] } }),
    })
    renderPage()
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Contraseña'), 'x')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await user.type(await screen.findByLabelText('Código de 6 dígitos'), '123456')
    await user.click(screen.getByRole('button', { name: 'Activar' }))

    const done = await screen.findByRole('button', { name: 'Listo' })
    expect(done).toBeDisabled()
    await user.click(screen.getByLabelText('Ya guardé mis códigos en un lugar seguro'))
    expect(done).toBeEnabled()
  })

  it('muestra el error cuando el código de confirmación no es correcto', async () => {
    mockRoutes({
      ...OTHER_PANELS,
      'GET /auth/mfa': () => respond(200, DISABLED),
      'POST /auth/mfa/setup': () => respond(200, { data: { secret: 'S', otpauth_uri: 'otpauth://totp/x?secret=S' } }),
      'POST /auth/mfa/confirm': () =>
        respond(422, { title: 'x', detail: 'x', errors: { code: ['El código no es correcto.'] } }),
    })
    renderPage()
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Contraseña'), 'x')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    await user.type(await screen.findByLabelText('Código de 6 dígitos'), '000000')
    await user.click(screen.getByRole('button', { name: 'Activar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('El código no es correcto.')
  })

  it('con contraseña equivocada en el alta muestra el error del campo', async () => {
    mockRoutes({
      ...OTHER_PANELS,
      'GET /auth/mfa': () => respond(200, DISABLED),
      'POST /auth/mfa/setup': () =>
        respond(422, { title: 'x', detail: 'x', errors: { password: ['La contraseña no es correcta.'] } }),
    })
    renderPage()
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Contraseña'), 'mala')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(await screen.findByText('La contraseña no es correcta.')).toBeInTheDocument()
  })

  it('con MFA activa muestra el estado y los códigos restantes', async () => {
    mockRoutes({
      ...OTHER_PANELS, 'GET /auth/mfa': () => respond(200, ENABLED) })
    renderPage()

    expect(await screen.findByText('Activada')).toBeInTheDocument()
    expect(screen.getByText(/desde el 20 de diciembre de 2026/)).toBeInTheDocument()
    expect(screen.getByText('8')).toBeInTheDocument()
  })

  it('avisa cuando quedan pocos códigos de recuperación', async () => {
    mockRoutes({
      ...OTHER_PANELS, 'GET /auth/mfa': () => respond(200, { data: { ...ENABLED.data, recovery_codes_remaining: 1 } }) })
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('Te quedan pocos códigos')
  })

  it('desactivar pide contraseña y código y envía ambos', async () => {
    const { bodyOf } = mockRoutes({
      ...OTHER_PANELS,
      'GET /auth/mfa': () => respond(200, ENABLED),
      'POST /auth/mfa/disable': () => respond(204),
    })
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Desactivar' }))
    await user.type(screen.getByLabelText('Contraseña'), 'secreto-123')
    await user.type(screen.getByLabelText('Código de tu aplicación o de recuperación'), '123456')
    await user.click(screen.getByRole('button', { name: 'Desactivar' }))

    await waitFor(() => expect(bodyOf('POST /auth/mfa/disable')).toEqual({ password: 'secreto-123', code: '123456' }))
  })

  it('regenerar códigos muestra los nuevos una sola vez', async () => {
    mockRoutes({
      ...OTHER_PANELS,
      'GET /auth/mfa': () => respond(200, ENABLED),
      'POST /auth/mfa/recovery-codes': () => respond(200, { data: { recovery_codes: ['nuevo-00001'] } }),
    })
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Generar nuevos códigos' }))
    await user.type(screen.getByLabelText('Contraseña'), 'secreto-123')
    await user.type(screen.getByLabelText('Código de tu aplicación o de recuperación'), '123456')
    await user.click(screen.getByRole('button', { name: 'Generar códigos' }))

    expect(await screen.findByText('nuevo-00001')).toBeInTheDocument()
  })

  it('avisa si el rol exige activar la verificación', async () => {
    mockRoutes({
      ...OTHER_PANELS, 'GET /auth/mfa': () => respond(200, DISABLED) })
    renderPage(makeSession({ mfa: { enabled: false, required: true, enrollment_required: true } }))

    expect(await screen.findByText(/Tu rol exige la verificación en dos pasos/)).toBeInTheDocument()
  })
})
