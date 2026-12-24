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
    { name: 'clinic_admin', permissions: ['admin.users.manage', 'clients.client.view'], users_count: 1, locked: true, custom: false },
    { name: 'receptionist', permissions: ['clients.client.view', 'clients.client.create'], users_count: 2, locked: false, custom: false },
    { name: 'Auxiliar de farmacia', permissions: ['clients.client.view'], users_count: 0, locked: false, custom: true },
    { name: 'Pasante', permissions: ['clients.client.view'], users_count: 3, locked: false, custom: true },
  ],
  meta: { permissions: ['admin.users.manage', 'clients.client.view', 'clients.client.create', 'patients.patient.view', 'patients.patient.update'] },
}

function setup() {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions: ['admin.roles.manage'] }) })
    if (init?.method === 'POST' && url.endsWith('/roles')) return json({ data: { ...ROLES.data[2], name: JSON.parse(String(init.body)).name } }, 201)
    if (init?.method === 'DELETE') return json(null, 204)
    if (init?.method === 'PUT') return json({ data: { ...ROLES.data[2], name: JSON.parse(String(init.body)).name ?? ROLES.data[2].name } })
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

  it('los perfiles base no ofrecen cambiar nombre ni eliminar', async () => {
    setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Recepción/ }))
    await screen.findByRole('form', { name: 'Permisos de Recepción' })
    expect(screen.queryByRole('button', { name: 'Cambiar nombre' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Eliminar perfil' })).not.toBeInTheDocument()
  })

  it('crea un perfil partiendo de otro y lo deja seleccionado', async () => {
    const mock = setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nuevo perfil' }))
    const form = screen.getByRole('form', { name: 'Nuevo perfil' })
    await user.type(within(form).getByLabelText('Nombre del perfil'), 'Caja')
    await user.click(within(form).getByRole('combobox', { name: 'Partir de' }))
    await user.click(screen.getByRole('option', { name: 'Recepción' }))
    await user.click(within(form).getByRole('button', { name: 'Crear perfil' }))

    const post = mock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(String(post[1]?.body))).toEqual({ name: 'Caja', copy_from: 'receptionist' })
  })

  it('muestra el error de nombre repetido bajo el campo', async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/auth/me')) return json({ data: makeSession({ permissions: ['admin.roles.manage'] }) })
      if (init?.method === 'POST') return json({ message: 'x', errors: { name: ['Ya existe un perfil con ese nombre. Usa otro.'] } }, 422)
      return json(ROLES)
    })
    vi.stubGlobal('fetch', fetchMock)
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RolesPanel />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nuevo perfil' }))
    await user.type(screen.getByLabelText('Nombre del perfil'), 'Auxiliar de farmacia')
    await user.click(screen.getByRole('button', { name: 'Crear perfil' }))

    expect(await screen.findByText('Ya existe un perfil con ese nombre. Usa otro.')).toBeInTheDocument()
  })

  it('cambia el nombre de un perfil propio', async () => {
    const mock = setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Auxiliar de farmacia/ }))
    await user.click(await screen.findByRole('button', { name: 'Cambiar nombre' }))
    const input = screen.getByLabelText('Nuevo nombre')
    await user.clear(input)
    await user.type(input, 'Auxiliar clínico')
    await user.click(screen.getByRole('button', { name: 'Guardar nombre' }))

    const put = mock.mock.calls.find(([, init]) => init?.method === 'PUT')!
    expect(put[0]).toContain('/roles/Auxiliar%20de%20farmacia')
    expect(JSON.parse(String(put[1]?.body))).toEqual({ name: 'Auxiliar clínico' })
  })

  it('elimina un perfil propio sin personas, pidiendo confirmar antes', async () => {
    const mock = setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Auxiliar de farmacia/ }))
    await user.click(await screen.findByRole('button', { name: 'Eliminar perfil' }))
    expect(mock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)
    expect(screen.getByRole('alertdialog', { name: 'Eliminar perfil' })).toHaveTextContent('Auxiliar de farmacia')
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }))

    const del = mock.mock.calls.find(([, init]) => init?.method === 'DELETE')!
    expect(del[0]).toContain('/roles/Auxiliar%20de%20farmacia')
  })

  it('no deja eliminar un perfil que alguien todavía tiene y lo explica', async () => {
    setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Pasante/ }))
    expect(await screen.findByRole('button', { name: 'Eliminar perfil' })).toBeDisabled()
    expect(screen.getByText(/primero cambia el perfil de las personas/)).toBeInTheDocument()
  })
})
