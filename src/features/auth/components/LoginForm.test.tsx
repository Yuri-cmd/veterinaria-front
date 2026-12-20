import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sessionQueryKey } from '../../../shared/auth'
import { LoginForm } from './LoginForm'

function respond(status: number, body?: unknown, headers: Record<string, string> = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers })
}

/** Simula el servidor: la cookie CSRF siempre responde 204 y el login lo decide cada prueba. */
function mockServer(login: () => Response) {
  const fetchMock = vi.fn(async (url: string) => (url.includes('csrf-cookie') ? respond(204) : login()))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderForm() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <LoginForm />
    </QueryClientProvider>,
  )
  return client
}

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Correo'), email)
  await user.type(screen.getByLabelText('Contraseña'), password)
  await user.click(screen.getByRole('button', { name: 'Ingresar' }))
}

describe('LoginForm', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
  })

  it('pide los datos faltantes sin llamar al servidor', async () => {
    const fetchMock = mockServer(() => respond(200))
    renderForm()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Ingresar' }))

    expect(await screen.findByText('Ingresa tu correo.')).toBeInTheDocument()
    expect(screen.getByText('Ingresa tu contraseña.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('guarda al usuario en la sesión cuando las credenciales son correctas', async () => {
    mockServer(() => respond(200, { data: { id: '01ABC', name: 'Ana', email: 'ana@clinica.test' } }))
    const client = renderForm()

    await fillAndSubmit('ana@clinica.test', 'secreto-123')

    await waitFor(() => expect(client.getQueryData(sessionQueryKey)).toEqual({ id: '01ABC', name: 'Ana', email: 'ana@clinica.test' }))
  })

  it('muestra un mensaje genérico cuando el servidor rechaza las credenciales', async () => {
    mockServer(() =>
      respond(422, { title: 'Datos no válidos', detail: 'Revisa los campos marcados.', errors: { email: ['Las credenciales no son correctas.'] } }),
    )
    renderForm()

    await fillAndSubmit('ana@clinica.test', 'incorrecta')

    expect(await screen.findByRole('alert')).toHaveTextContent('Las credenciales no son correctas.')
  })

  it('indica cuánto esperar cuando el acceso está bloqueado', async () => {
    mockServer(() => respond(429, { title: 'Demasiadas peticiones', detail: 'x' }, { 'Retry-After': '300' }))
    renderForm()

    await fillAndSubmit('ana@clinica.test', 'incorrecta')

    expect(await screen.findByRole('alert')).toHaveTextContent('Inténtalo de nuevo en 5 minutos.')
  })

  it('avisa de un fallo de conexión sin culpar a las credenciales', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    renderForm()

    await fillAndSubmit('ana@clinica.test', 'secreto-123')

    expect(await screen.findByRole('alert')).toHaveTextContent('Revisa tu conexión')
  })
})
