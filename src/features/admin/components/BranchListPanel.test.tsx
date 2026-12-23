import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { BranchListPanel } from './BranchListPanel'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const CENTRAL = { id: 'B1', name: 'Sede Central', code: 'CENTRAL', address: 'Av. Lima 100', status: 'active', lock_version: 0 }
const NORTE = { id: 'B2', name: 'Sede Norte', code: 'NORTE', address: null, status: 'inactive', lock_version: 3 }

function setup(permissions: string[], limit: number | null = null, branches = [CENTRAL, NORTE]) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (url.endsWith('/organization/plan')) {
      return json({
        data: {
          plan: 'x',
          plan_label: 'X',
          limits: { branches: { used: 1, limit }, users: { used: 1, limit: null }, storage_mb: { used: null, limit: null } },
          modules: [],
        },
      })
    }
    if (url.endsWith('/branches') && (init?.method ?? 'GET') === 'GET') return json({ data: branches })
    return json({ data: CENTRAL }, init?.method === 'POST' ? 201 : 200)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BranchListPanel />
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('BranchListPanel', () => {
  it('lista las sedes con su estado y dirección; quien solo consulta no ve acciones', async () => {
    setup(['admin.branches.view'])

    expect(await screen.findByText('Sede Central')).toBeInTheDocument()
    expect(screen.getByText('Av. Lima 100')).toBeInTheDocument()
    expect(screen.getByText('Sin dirección')).toBeInTheDocument()
    expect(screen.getByText('Activa')).toBeInTheDocument()
    expect(screen.getByText('Inactiva')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nueva sede' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Editar/ })).not.toBeInTheDocument()
  })

  it('crea una sede con el código generado del nombre', async () => {
    const fetchMock = setup(['admin.branches.view', 'admin.branches.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nueva sede' }))
    const form = screen.getByRole('form', { name: 'Nueva sede' })
    expect(screen.queryByLabelText('Código')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Nombre'), 'Sede Sur Lima')
    await user.type(screen.getByLabelText('Dirección (opcional)'), 'Jr. Nuevo 45')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/branches') && init?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ name: 'Sede Sur Lima', code: 'SEDE-SUR-LIMA', address: 'Jr. Nuevo 45' })
    expect(form).not.toBeInTheDocument()
  })

  it('edita enviando la versión vista y permite desactivar la sede', async () => {
    const fetchMock = setup(['admin.branches.view', 'admin.branches.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Editar Sede Norte' }))
    expect(screen.getByRole('checkbox', { name: 'Sede activa' })).not.toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: 'Sede activa' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    const put = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/branches/B2') && init?.method === 'PUT')
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({ name: 'Sede Norte', address: null, status: 'active', lock_version: 3 })
  })

  it('al llegar al límite del plan deshabilita "Nueva sede" y lo explica', async () => {
    setup(['admin.branches.view', 'admin.branches.manage'], 1)

    expect(await screen.findByRole('button', { name: 'Nueva sede' })).toBeDisabled()
    expect(await screen.findByText(/Llegaste al límite de sedes de tu plan/)).toBeInTheDocument()
  })

  it('muestra bajo el nombre el error de un código repetido', async () => {
    const fetchMock = setup(['admin.branches.view', 'admin.branches.manage'])
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.includes('/auth/me')) return json({ data: makeSession({ permissions: ['admin.branches.manage'] }) })
      if (url.endsWith('/organization/plan')) return json({ data: { plan: 'x', plan_label: 'X', limits: { branches: { used: 1, limit: null }, users: { used: 1, limit: null }, storage_mb: { used: null, limit: null } }, modules: [] } })
      if (url.endsWith('/branches') && init?.method === 'POST') return json({ message: 'x', errors: { code: ['Ya existe una sede con ese código.'] } }, 422)
      return json({ data: [CENTRAL] })
    })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nueva sede' }))
    await user.type(screen.getByLabelText('Nombre'), 'Sede Central')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText(/Ya existe una sede con un nombre parecido/)).toBeInTheDocument()
  })
})
