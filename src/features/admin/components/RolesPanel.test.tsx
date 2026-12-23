import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { RolesPanel } from './RolesPanel'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const ROLES = {
  data: [
    { name: 'clinic_admin', permissions: ['admin.users.manage', 'clients.client.view'], users_count: 1, locked: true },
    { name: 'receptionist', permissions: ['clients.client.view', 'clients.client.create'], users_count: 2, locked: false },
  ],
  meta: { permissions: ['admin.users.manage', 'clients.client.view', 'clients.client.create', 'patients.patient.view', 'patients.patient.update'] },
}

function setup() {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions: ['admin.roles.manage'] }) })
    if (init?.method === 'PUT') return json({ data: ROLES.data[1] })
    if (url.endsWith('/roles')) return json(ROLES)
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RolesPanel />
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('RolesPanel', () => {
  it('lista los perfiles con su descripción y el número de personas', async () => {
    setup()

    const profiles = await screen.findByRole('list', { name: 'Perfiles' })
    expect(within(profiles).getByRole('button', { name: /Recepción/ })).toHaveTextContent('2 personas')
    expect(within(profiles).getByRole('button', { name: /Administración de la clínica/ })).toHaveTextContent('1 persona')
    expect(screen.getByText(/Administra la clínica: usuarios/)).toBeInTheDocument()
  })

  it('el rol de administración se ve en solo lectura: niveles deshabilitados y sin botón de guardar', async () => {
    setup()

    expect(await screen.findByText(/solo lectura/i)).toBeInTheDocument()
    const form = screen.getByRole('form', { name: 'Permisos de Administración de la clínica' })
    within(form)
      .getAllByRole('radio')
      .forEach((radio) => expect(radio).toBeDisabled())
    expect(screen.queryByRole('button', { name: 'Guardar permisos' })).not.toBeInTheDocument()
  })

  it('muestra el nivel de cada módulo: sin acceso, solo ver, completo o personalizado', async () => {
    setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Recepción/ }))
    const form = await screen.findByRole('form', { name: 'Permisos de Recepción' })
    // Clientes tiene ver + crear marcados: es el acceso completo del módulo (solo existen esos dos).
    expect(within(within(form).getByRole('radiogroup', { name: 'Acceso a Clientes' })).getByRole('radio', { name: 'Acceso completo' })).toBeChecked()
    expect(within(within(form).getByRole('radiogroup', { name: 'Acceso a Pacientes' })).getByRole('radio', { name: 'Sin acceso' })).toBeChecked()
  })

  it('cambia el nivel de un módulo, solo marca lo suyo y guarda únicamente si hay cambios', async () => {
    const mock = setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Recepción/ }))
    const form = await screen.findByRole('form', { name: 'Permisos de Recepción' })
    const save = within(form).getByRole('button', { name: 'Guardar permisos' })
    expect(save).toBeDisabled()

    await user.click(within(within(form).getByRole('radiogroup', { name: 'Acceso a Clientes' })).getByRole('radio', { name: 'Solo ver' }))
    await user.click(within(within(form).getByRole('radiogroup', { name: 'Acceso a Pacientes' })).getByRole('radio', { name: 'Solo ver' }))
    expect(within(form).getByText('Tienes cambios sin guardar.')).toBeInTheDocument()
    await user.click(save)

    const put = mock.mock.calls.find(([, init]) => init?.method === 'PUT')!
    expect(put[0]).toContain('/roles/receptionist')
    const sent = JSON.parse(String(put[1]?.body)).permissions as string[]
    expect([...sent].sort()).toEqual(['clients.client.view', 'patients.patient.view'])
  })

  it('el detalle permite marcar permisos sueltos y el módulo queda como personalizado', async () => {
    setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Recepción/ }))
    const form = await screen.findByRole('form', { name: 'Permisos de Recepción' })
    await user.click(within(form).getByRole('button', { name: 'Ver el detalle de Pacientes' }))
    await user.click(within(form).getByLabelText('Editar'))

    expect(within(form).getByText('Personalizado')).toBeInTheDocument()
    expect(within(within(form).getByRole('radiogroup', { name: 'Acceso a Pacientes' })).queryByRole('radio', { checked: true })).not.toBeInTheDocument()
  })
})
