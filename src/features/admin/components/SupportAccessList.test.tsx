import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { SupportAccessList } from './SupportAccessList'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const BASE = { organization_id: 'ORG', expires_at: '2026-12-23T20:30:00.000000Z', support_user: 'Soporte VMS' }
const GRANTS = [
  { ...BASE, id: 'A', reason: 'Ticket 1: revisar las recetas', revoked_at: null, active: true },
  { ...BASE, id: 'B', reason: 'Ticket 2: ajustar el horario', revoked_at: '2026-12-22T15:00:00.000000Z', active: false },
  { ...BASE, id: 'C', reason: 'Ticket 3: revisar catálogos', revoked_at: null, active: false },
]

function setup(grants: unknown[]) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions: ['admin.organization.manage'] }) })
    if (url.endsWith('/support-access') && (init?.method ?? 'GET') === 'GET') return json({ data: grants })
    return new Response(null, { status: 204 })
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SupportAccessList />
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('SupportAccessList', () => {
  it('lista los accesos con su estado y motivo, y solo ofrece revocar el vigente', async () => {
    const fetchMock = setup(GRANTS)
    const user = userEvent.setup()

    const items = await screen.findAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(items[0]).toHaveTextContent('Vigente')
    expect(items[0]).toHaveTextContent('Ticket 1')
    expect(items[1]).toHaveTextContent('Revocado')
    expect(items[2]).toHaveTextContent('Venció')
    expect(screen.getAllByRole('button', { name: /Revocar el acceso/ })).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Revocar el acceso de Soporte VMS' }))
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/support-access/A/revoke') && init?.method === 'POST')
    expect(post).toBeDefined()
  })

  it('si el soporte nunca entró, lo dice', async () => {
    setup([])

    expect(await screen.findByText('El soporte no ha entrado a tu clínica.')).toBeInTheDocument()
  })
})
