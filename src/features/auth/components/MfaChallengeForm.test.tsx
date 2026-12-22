import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sessionQueryKey } from '../../../shared/auth'
import { mockRoutes, respond } from '../../../test/server'
import { MfaChallengeForm } from './MfaChallengeForm'

function renderForm(onCancel = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MfaChallengeForm onCancel={onCancel} />
    </QueryClientProvider>,
  )

  return { client, onCancel }
}

describe('MfaChallengeForm', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
  })

  it('pide el código antes de llamar al servidor', async () => {
    const { fetchMock } = mockRoutes({})
    renderForm()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Verificar' }))

    expect(await screen.findByText('Ingresa el código.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('con el código correcto deja la sesión iniciada', async () => {
    const { bodyOf } = mockRoutes({
      'POST /auth/mfa/challenge': () => respond(200, { data: { id: '01ABC', name: 'Ana', email: 'ana@clinica.test' } }),
    })
    const { client } = renderForm()

    await userEvent.setup().type(screen.getByLabelText('Código de verificación'), '123456')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Verificar' }))

    await waitFor(() => expect(client.getQueryData(sessionQueryKey)).toMatchObject({ id: '01ABC' }))
    expect(bodyOf('POST /auth/mfa/challenge')).toEqual({ code: '123456' })
  })

  it('muestra el error del servidor cuando el código no es correcto', async () => {
    mockRoutes({
      'POST /auth/mfa/challenge': () =>
        respond(422, { title: 'Datos no válidos', detail: 'x', errors: { code: ['El código no es correcto.'] } }),
    })
    renderForm()

    await userEvent.setup().type(screen.getByLabelText('Código de verificación'), '000000')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Verificar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('El código no es correcto.')
  })

  it('indica cuánto esperar tras demasiados intentos', async () => {
    mockRoutes({ 'POST /auth/mfa/challenge': () => respond(429, { title: 'x', detail: 'x' }, { 'Retry-After': '120' }) })
    renderForm()

    await userEvent.setup().type(screen.getByLabelText('Código de verificación'), '000000')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Verificar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Inténtalo de nuevo en 2 minutos.')
  })

  it('permite cambiar a un código de recuperación y volver', async () => {
    renderForm()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Usar un código de recuperación' }))
    expect(screen.getByLabelText('Código de recuperación')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Usar el código de mi aplicación' }))
    expect(screen.getByLabelText('Código de verificación')).toBeInTheDocument()
  })

  it('Volver regresa al formulario de contraseña', async () => {
    const { onCancel } = renderForm()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Volver' }))

    expect(onCancel).toHaveBeenCalledOnce()
  })
})
