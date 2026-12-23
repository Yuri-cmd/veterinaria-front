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
  meta: { permissions: ['admin.users.manage', 'clients.client.view', 'clients.client.create', 'patients.patient.view'] },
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
  it('el rol de administración se ve en solo lectura y sin botón de guardar', async () => {
    setup()

    expect(await screen.findByText(/solo lectura/i)).toBeInTheDocument()
    const form = screen.getByRole('form', { name: 'Permisos de Administración de la clínica' })
    within(form)
      .getAllByRole('checkbox')
      .forEach((box) => expect(box).toBeDisabled())
    expect(screen.queryByRole('button', { name: 'Guardar permisos' })).not.toBeInTheDocument()
  })

  it('agrupa los permisos por módulo y guarda los marcados de otro rol', async () => {
    const mock = setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('combobox', { name: 'Rol' }))
    await user.click(await screen.findByRole('option', { name: 'Recepción' }))
    const form = await screen.findByRole('form', { name: 'Permisos de Recepción' })
    expect(within(form).getByText('Clientes')).toBeInTheDocument()
    expect(within(form).getByText('Pacientes')).toBeInTheDocument()

    await user.click(within(form).getByLabelText('Crear'))
    // Un botón "Marcar todos" por módulo: el último es el de Pacientes.
    await user.click(within(form).getAllByRole('button', { name: 'Marcar todos' }).at(-1)!)
    await user.click(within(form).getByRole('button', { name: 'Guardar permisos' }))

    const put = mock.mock.calls.find(([, init]) => init?.method === 'PUT')!
    expect(put[0]).toContain('/roles/receptionist')
    const sent = JSON.parse(String(put[1]?.body)).permissions as string[]
    expect(sent).toEqual(expect.arrayContaining(['clients.client.view', 'patients.patient.view']))
    expect(sent).not.toContain('clients.client.create')
  })
})
