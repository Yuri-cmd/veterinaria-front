import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../shared/branch/activeBranch'
import { makeSession } from '../../test/session'
import { SupportBanner } from './SupportBanner'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const IN_AN_HOUR = new Date(Date.now() + 60 * 60_000).toISOString()

const GRANT = {
  id: 'G1',
  organization_id: 'ORG',
  reason: 'Ticket 4821: revisar por qué no salen las recetas',
  expires_at: IN_AN_HOUR,
  revoked_at: null,
  active: true,
  support_user: 'Soporte VMS',
}

function setup(session: ReturnType<typeof makeSession>, grants: unknown[] = []) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('/auth/me')) return json({ data: session })
    if (url.endsWith('/support-access') && (init?.method ?? 'GET') === 'GET') return json({ data: grants })
    return new Response(null, { status: 204 })
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SupportBanner />
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('SupportBanner', () => {
  it('el soporte con un acceso abierto ve en qué clínica está, cuánto le queda y puede terminarlo', async () => {
    const fetchMock = setup(
      makeSession({
        is_platform_admin: true,
        organization: null,
        permissions: ['platform.support.break_glass'],
        support_access: { id: 'G9', organization_id: 'ORG', organization_name: 'Veterinaria Demo', reason: 'x', expires_at: IN_AN_HOUR },
      }),
    )
    const user = userEvent.setup()

    const banner = await screen.findByRole('status', { name: 'Acceso de soporte activo' })
    expect(banner).toHaveTextContent('Veterinaria Demo')
    expect(banner).toHaveTextContent('solo lectura')
    expect(banner).toHaveTextContent(/Quedan (59|60) min/)

    await user.click(screen.getByRole('button', { name: 'Terminar acceso' }))
    const del = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/platform/support-access/G9') && init?.method === 'DELETE')
    expect(del).toBeDefined()
  })

  it('la administración ve quién del soporte tiene acceso, el motivo, y puede revocarlo', async () => {
    const fetchMock = setup(makeSession({ permissions: ['admin.organization.manage'] }), [GRANT])
    const user = userEvent.setup()

    const banner = await screen.findByRole('status', { name: 'Acceso de soporte activo' })
    expect(banner).toHaveTextContent('Soporte VMS')
    expect(banner).toHaveTextContent('Ticket 4821')

    await user.click(screen.getByRole('button', { name: 'Revocar acceso' }))
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/support-access/G1/revoke') && init?.method === 'POST')
    expect(post).toBeDefined()
  })

  it('no muestra nada si no hay un acceso vigente (vencido o revocado no cuenta)', async () => {
    setup(makeSession({ permissions: ['admin.organization.manage'] }), [{ ...GRANT, active: false, revoked_at: IN_AN_HOUR }])

    await screen.findByRole('status', { hidden: true }).catch(() => undefined)
    expect(screen.queryByRole('status', { name: 'Acceso de soporte activo' })).not.toBeInTheDocument()
  })

  it('quien no administra la clínica no consulta ni ve los accesos de soporte', async () => {
    const fetchMock = setup(makeSession({ permissions: ['clients.client.view'] }), [GRANT])

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(screen.queryByRole('status', { name: 'Acceso de soporte activo' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/support-access'))).toBe(false)
  })
})
