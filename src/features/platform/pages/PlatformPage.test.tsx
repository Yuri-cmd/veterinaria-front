import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PlatformPage } from './PlatformPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const CLINIC = {
  id: 'ORG1',
  name: 'Veterinaria Demo',
  ruc: '20123456786',
  status: 'active',
  plan: 'complete',
  plan_label: 'Integral',
  branches: { used: 2, limit: null },
  users: { used: 5, limit: null },
  modules_enabled: 12,
}

const CATALOG = {
  plans: [
    { key: 'essential', label: 'Esencial', features: ['pharmacy'], limits: { max_branches: 1, max_users: 5, storage_quota_mb: 5120 } },
    { key: 'complete', label: 'Integral', features: ['pharmacy', 'laboratory', 'billing'], limits: { max_branches: null, max_users: null, storage_quota_mb: null } },
  ],
  features: [
    { key: 'pharmacy', label: 'Farmacia' },
    { key: 'laboratory', label: 'Laboratorio' },
    { key: 'billing', label: 'Facturación' },
  ],
}

const PLAN = {
  organization_id: 'ORG1',
  plan: 'complete',
  limits: { max_branches: null, max_users: null, storage_quota_mb: null },
  enabled: ['pharmacy', 'laboratory', 'billing'],
  read_only: [],
}

function setup() {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith('/platform/organizations')) return json({ data: [CLINIC], meta: { modules_total: 12 } })
    if (url.endsWith('/platform/plans')) return json({ data: CATALOG })
    if (url.endsWith('/platform/organizations/ORG1/plan') && (init?.method ?? 'GET') === 'GET') return json({ data: PLAN })
    return json({ data: PLAN })
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PlatformPage />
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe('PlatformPage', () => {
  it('lista las clínicas con su plan y su uso', async () => {
    setup()

    const table = await screen.findByRole('table', { name: 'Clínicas' })
    expect(table).toHaveTextContent('Veterinaria Demo')
    expect(table).toHaveTextContent('Integral')
    expect(table).toHaveTextContent('2 de ilimitado')
    expect(table).toHaveTextContent('12 de 12')
  })

  it('avisa qué módulos pasan a solo lectura antes de cambiar de plan, y solo cambia al confirmar', async () => {
    const fetchMock = setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Gestionar Veterinaria Demo' }))
    await user.click(await screen.findByRole('button', { name: 'Cambiar a Esencial' }))

    const confirm = await screen.findByRole('group', { name: 'Confirmar cambio de plan' })
    expect(confirm).toHaveTextContent('Laboratorio, Facturación')
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Sí, cambiar de plan' }))

    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(String(put?.[0])).toMatch(/\/platform\/organizations\/ORG1\/plan$/)
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({ plan: 'essential' })
  })

  it('activa o desactiva un módulo suelto', async () => {
    const fetchMock = setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Gestionar Veterinaria Demo' }))
    await user.click(await screen.findByRole('switch', { name: 'Laboratorio: activo' }))

    const put = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/features') && init?.method === 'PUT')
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({ feature: 'laboratory', enabled: false })
  })

  it('Nueva clínica abre el alta en pasos y Cancelar vuelve a la lista', async () => {
    setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nueva clínica' }))
    expect(screen.getByLabelText('Razón social')).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: 'Clínicas' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByRole('table', { name: 'Clínicas' })).toBeInTheDocument()
  })
})
