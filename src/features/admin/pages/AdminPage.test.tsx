import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { AdminPage } from './AdminPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const CATALOGS = [
  { key: 'species', label: 'Especies', parent: null, clinic_editable: true },
  { key: 'unit', label: 'Unidades', parent: null, clinic_editable: false },
]

const item = (patch: Record<string, unknown> = {}) => ({
  code: 'dog',
  name: 'Perro',
  parent_code: null,
  is_active: true,
  is_system: true,
  sort_order: 1,
  lock_version: 0,
  ...patch,
})

function setup(permissions: string[], items = [item()]) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (url.endsWith('/catalogs')) return json({ data: CATALOGS })
    if (url.includes('/catalogs/species') && (init?.method ?? 'GET') === 'GET') return json({ data: items })
    if (url.includes('/staff')) return json({ data: [] })
    return json({ data: [] })
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AdminPage />
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('AdminPage', () => {
  it('muestra solo las pestañas que el usuario puede ver', async () => {
    setup(['catalogs.catalog.view', 'staff.staff.view'])

    expect(await screen.findByRole('tab', { name: 'Catálogos' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Equipo' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Mi clínica' })).not.toBeInTheDocument()
  })

  it('agrupa las vistas de una sección en subpestañas y muestra una a la vez', async () => {
    setup(['admin.branches.view'])
    const user = userEvent.setup()

    expect(await screen.findByRole('tab', { name: 'Mis sedes' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Horario' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Áreas' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Recursos' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Feriados' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Mis sedes' })).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Feriados' }))
    expect(screen.getByRole('region', { name: 'Feriados' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Mis sedes' })).not.toBeInTheDocument()
  })

  it('quien solo consulta ve los elementos sin acciones de edición', async () => {
    setup(['catalogs.catalog.view'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('combobox', { name: /catálogo/i }))
    await user.click(await screen.findByRole('option', { name: 'Especies' }))

    expect(await screen.findByText('Perro')).toBeInTheDocument()
    expect(screen.getByText('Sistema')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Renombrar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Agregar' })).not.toBeInTheDocument()
  })

  it('quien administra puede renombrar, pero no eliminar un elemento del sistema', async () => {
    const fetchMock = setup(['catalogs.catalog.view', 'admin.catalogs.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('combobox', { name: /catálogo/i }))
    await user.click(await screen.findByRole('option', { name: 'Especies' }))
    await screen.findByText('Perro')

    expect(screen.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Renombrar' }))
    await user.clear(screen.getByLabelText('Nombre de Perro'))
    await user.type(screen.getByLabelText('Nombre de Perro'), 'Canino')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(put?.[0]).toContain('/catalogs/species/dog')
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({ name: 'Canino', lock_version: 0 })
  })

  it('en un catálogo del sistema no ofrece agregar elementos', async () => {
    setup(['catalogs.catalog.view', 'admin.catalogs.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('combobox', { name: /catálogo/i }))
    await user.click(await screen.findByRole('option', { name: 'Unidades' }))

    expect(await screen.findByText(/catálogo es del sistema/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Agregar' })).not.toBeInTheDocument()
  })
})
