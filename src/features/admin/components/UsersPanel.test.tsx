import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { UsersPanel } from './UsersPanel'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const problem = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify({ title: 'Error', status, ...body }), { status, headers: { 'Content-Type': 'application/problem+json' } })

const ME = { id: 'U0', name: 'Administrador', email: 'admin@clinica.test', status: 'active', roles: ['clinic_admin'], branch_ids: [], mfa_enabled: true, is_self: true }
const VET = { id: 'U1', name: 'Sofía Martínez', email: 'vet@clinica.test', status: 'active', roles: ['veterinarian'], branch_ids: ['B1'], mfa_enabled: false, is_self: false }
const OLD = { id: 'U2', name: 'Rosa Quispe', email: 'rosa@clinica.test', status: 'suspended', roles: ['receptionist'], branch_ids: ['B1'], mfa_enabled: false, is_self: false }
const OPTIONS = {
  roles: ['clinic_admin', 'lab_technician', 'receptionist', 'veterinarian'],
  branches: [{ id: 'B1', name: 'Sede Central', code: 'CENTRAL' }],
}

interface Overrides {
  onPost?: (url: string) => Response
  onPut?: (url: string) => Response
}

function setup(overrides: Overrides = {}) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions: ['admin.users.manage'] }) })
    if (method === 'POST') return overrides.onPost?.(url) ?? json({ data: VET }, 201)
    if (method === 'PUT') return overrides.onPut?.(url) ?? json({ data: VET })
    if (url.endsWith('/users/options')) return json({ data: OPTIONS })
    if (url.endsWith('/users')) return json({ data: [ME, VET, OLD] })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <UsersPanel />
    </QueryClientProvider>,
  )
  return fetchMock
}

const callsTo = (mock: ReturnType<typeof setup>, method: string) => mock.mock.calls.filter(([, init]) => init?.method === method)

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('UsersPanel', () => {
  it('muestra roles en español, estado y MFA, y no ofrece suspenderse a uno mismo', async () => {
    setup()

    expect(await screen.findByText('Medicina veterinaria')).toBeInTheDocument()
    expect(screen.getByText('Tú')).toBeInTheDocument()
    expect(screen.getByText('Verificación en 2 pasos')).toBeInTheDocument()
    expect(screen.getByText('Suspendido')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Suspender a Administrador' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Suspender a Sofía Martínez' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reactivar a Rosa Quispe' })).toBeInTheDocument()
  })

  it('crea un usuario con roles y sedes, sin pedir contraseña', async () => {
    const mock = setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nuevo usuario' }))
    const form = screen.getByRole('form', { name: 'Nuevo usuario' })
    expect(within(form).queryByLabelText(/contraseña/i)).not.toBeInTheDocument()
    await user.type(within(form).getByLabelText('Nombre'), 'Marco Vargas')
    await user.type(within(form).getByLabelText('Correo'), 'marco@clinica.test')
    expect(within(form).getByRole('button', { name: 'Siguiente' })).toBeEnabled()
    await user.click(within(form).getByRole('button', { name: 'Siguiente' }))
    await user.click(within(form).getByLabelText('Laboratorio'))
    await user.click(within(form).getByRole('button', { name: 'Siguiente' }))
    await user.click(within(form).getByLabelText('Sede Central'))
    expect(within(form).getByText(/Vas a crear a/)).toHaveTextContent('Marco Vargas')
    await user.click(within(form).getByRole('button', { name: 'Crear usuario' }))

    const [url, init] = callsTo(mock, 'POST')[0]!
    expect(url).toContain('/users')
    expect(JSON.parse(String(init?.body))).toEqual({ name: 'Marco Vargas', email: 'marco@clinica.test', roles: ['lab_technician'], branch_ids: ['B1'] })
  })

  it('muestra bajo el campo el error de un correo repetido', async () => {
    setup({ onPost: () => problem(422, { detail: 'Datos inválidos', errors: { email: ['Ya existe un usuario con ese correo.'] } }) })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nuevo usuario' }))
    const form = screen.getByRole('form', { name: 'Nuevo usuario' })
    await user.type(within(form).getByLabelText('Nombre'), 'Marco Vargas')
    await user.type(within(form).getByLabelText('Correo'), 'vet@clinica.test')
    await user.click(within(form).getByRole('button', { name: 'Siguiente' }))
    await user.click(within(form).getByLabelText('Laboratorio'))
    await user.click(within(form).getByRole('button', { name: 'Siguiente' }))
    await user.click(within(form).getByRole('button', { name: 'Crear usuario' }))

    // El correo repetido es del primer paso: el formulario vuelve a él y muestra el error bajo el campo.
    expect(await screen.findByText('Ya existe un usuario con ese correo.')).toBeInTheDocument()
    expect(within(form).getByLabelText('Correo')).toBeInTheDocument()
  })

  it('no deja avanzar de paso mientras el actual esté incompleto', async () => {
    setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nuevo usuario' }))
    const form = screen.getByRole('form', { name: 'Nuevo usuario' })
    expect(within(form).getByRole('button', { name: 'Siguiente' })).toBeDisabled()
    await user.type(within(form).getByLabelText('Nombre'), 'Ana')
    await user.type(within(form).getByLabelText('Correo'), 'ana@clinica.test')
    await user.click(within(form).getByRole('button', { name: 'Siguiente' }))
    expect(within(form).getByRole('button', { name: 'Siguiente' })).toBeDisabled()
    await user.click(within(form).getByRole('button', { name: 'Atrás' }))
    expect(within(form).getByLabelText('Nombre')).toHaveValue('Ana')
  })

  it('al editarse a sí mismo solo envía el nombre y bloquea roles y sedes', async () => {
    const mock = setup({ onPut: () => json({ data: ME }) })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Editar a Administrador' }))
    const form = screen.getByRole('form', { name: 'Editar a Administrador' })
    expect(within(form).getByLabelText('Administración de la clínica')).toBeDisabled()
    await user.clear(within(form).getByLabelText('Nombre'))
    await user.type(within(form).getByLabelText('Nombre'), 'Administradora General')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    const [url, init] = callsTo(mock, 'PUT')[0]!
    expect(url).toContain('/users/U0')
    expect(JSON.parse(String(init?.body))).toEqual({ name: 'Administradora General' })
  })

  it('suspender exige un motivo y lo envía', async () => {
    const mock = setup({ onPost: () => json({ data: { ...VET, status: 'suspended' } }) })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Suspender a Sofía Martínez' }))
    expect(screen.getByRole('button', { name: 'Confirmar suspensión' })).toBeDisabled()
    await user.type(screen.getByLabelText('Motivo'), 'Licencia prolongada')
    await user.click(screen.getByRole('button', { name: 'Confirmar suspensión' }))

    const [url, init] = callsTo(mock, 'POST')[0]!
    expect(url).toContain('/users/U1/suspend')
    expect(JSON.parse(String(init?.body))).toEqual({ note: 'Licencia prolongada' })
  })

  it('avisa si la clínica se quedaría sin administrador', async () => {
    setup({ onPost: () => problem(409, { detail: 'La clínica debe conservar al menos un administrador activo.', code: 'last_admin' }) })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Suspender a Sofía Martínez' }))
    await user.type(screen.getByLabelText('Motivo'), 'Licencia prolongada')
    await user.click(screen.getByRole('button', { name: 'Confirmar suspensión' }))

    expect(await screen.findByText(/Otra persona cambió este registro|al menos un administrador activo/)).toBeInTheDocument()
  })
})
