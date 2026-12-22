import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockRoutes, respond } from '../../../test/server'
import { ForgotPasswordForm } from './ForgotPasswordForm'
import { ResetPasswordForm } from './ResetPasswordForm'

function renderWith(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
})

describe('ForgotPasswordForm', () => {
  it('valida el correo sin llamar al servidor', async () => {
    const { fetchMock } = mockRoutes({})
    renderWith(<ForgotPasswordForm />)

    await userEvent.setup().type(screen.getByLabelText('Correo'), 'no-es-un-correo')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Enviar enlace' }))

    expect(await screen.findByText('Ingresa un correo válido.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('muestra el aviso del servidor, que es el mismo exista o no la cuenta', async () => {
    const { bodyOf } = mockRoutes({
      'POST /auth/forgot-password': () => respond(202, { message: 'Si la cuenta existe, te enviamos un enlace.' }),
    })
    renderWith(<ForgotPasswordForm />)

    await userEvent.setup().type(screen.getByLabelText('Correo'), 'ana@clinica.test')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Enviar enlace' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Si la cuenta existe, te enviamos un enlace.')
    expect(bodyOf('POST /auth/forgot-password')).toEqual({ email: 'ana@clinica.test' })
  })

  it('indica cuánto esperar cuando se pidieron demasiados enlaces', async () => {
    mockRoutes({ 'POST /auth/forgot-password': () => respond(429, { title: 'x', detail: 'x' }, { 'Retry-After': '3600' }) })
    renderWith(<ForgotPasswordForm />)

    await userEvent.setup().type(screen.getByLabelText('Correo'), 'ana@clinica.test')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Enviar enlace' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Inténtalo de nuevo en 60 minutos.')
  })
})

describe('ResetPasswordForm', () => {
  async function fill(password: string, confirmation: string) {
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Contraseña nueva'), password)
    await user.type(screen.getByLabelText('Repite la contraseña'), confirmation)
    await user.click(screen.getByRole('button', { name: 'Cambiar contraseña' }))
  }

  it('exige la misma regla que el servidor sin llamarlo', async () => {
    const { fetchMock } = mockRoutes({})
    renderWith(<ResetPasswordForm token="tok" email="ana@clinica.test" />)

    await fill('corta1', 'corta1')

    expect(await screen.findByText('Usa al menos 10 caracteres.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('exige letras y números, y que ambas contraseñas coincidan', async () => {
    mockRoutes({})
    renderWith(<ResetPasswordForm token="tok" email="ana@clinica.test" />)

    await fill('solo-letras-aqui', 'otra-distinta')

    expect(await screen.findByText('Incluye al menos un número.')).toBeInTheDocument()
    expect(screen.getByText('Las contraseñas no coinciden.')).toBeInTheDocument()
  })

  it('envía el token y el correo del enlace junto con la contraseña nueva', async () => {
    const { bodyOf } = mockRoutes({
      'POST /auth/reset-password': () => respond(200, { message: 'Tu contraseña se actualizó. Ya puedes iniciar sesión.' }),
    })
    renderWith(<ResetPasswordForm token="tok-123" email="ana@clinica.test" />)

    await fill('clave-nueva-2026', 'clave-nueva-2026')

    expect(await screen.findByRole('status')).toHaveTextContent('Tu contraseña se actualizó.')
    expect(screen.getByRole('link', { name: 'Ir a iniciar sesión' })).toHaveAttribute('href', '/login')
    expect(bodyOf('POST /auth/reset-password')).toEqual({
      token: 'tok-123',
      email: 'ana@clinica.test',
      password: 'clave-nueva-2026',
      password_confirmation: 'clave-nueva-2026',
    })
  })

  it('muestra el aviso cuando el enlace venció o ya se usó', async () => {
    mockRoutes({
      'POST /auth/reset-password': () =>
        respond(422, { title: 'x', detail: 'x', errors: { token: ['El enlace no es válido o venció. Solicita uno nuevo.'] } }),
    })
    renderWith(<ResetPasswordForm token="viejo" email="ana@clinica.test" />)

    await fill('clave-nueva-2026', 'clave-nueva-2026')

    expect(await screen.findByRole('alert')).toHaveTextContent('El enlace no es válido o venció.')
  })
})
