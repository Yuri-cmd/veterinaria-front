import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import type { PlatformClinic } from '../api'
import { SupportAccessOpener } from './SupportAccessOpener'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const CLINIC: PlatformClinic = {
  id: 'ORG1',
  name: 'Veterinaria Demo',
  ruc: '20123456786',
  status: 'active',
  plan: 'complete',
  plan_label: 'Integral',
  branches: { used: 1, limit: null },
  users: { used: 1, limit: null },
  modules_enabled: 12,
}

function setup(session = makeSession({ is_platform_admin: true, organization: null, permissions: ['platform.support.break_glass'] }), postStatus = 201) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    void init
    if (url.includes('/auth/me')) return json({ data: session })
    if (url.endsWith('/platform/support-access')) {
      return postStatus === 201 ? json({ data: { id: 'G1' } }, 201) : json({ title: 'Acceso ya vigente', detail: 'Ya tienes un acceso de soporte vigente.', code: 'support_access_active' }, postStatus)
    }
    return json({ data: [] })
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SupportAccessOpener clinic={CLINIC} />
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('SupportAccessOpener', () => {
  it('exige un motivo de al menos 15 letras y manda motivo y duración', async () => {
    const fetchMock = setup()
    const user = userEvent.setup()

    const open = await screen.findByRole('button', { name: 'Abrir acceso de solo lectura' })
    expect(open).toBeDisabled()

    await user.type(screen.getByLabelText('Motivo'), 'corto')
    expect(open).toBeDisabled()

    await user.clear(screen.getByLabelText('Motivo'))
    await user.type(screen.getByLabelText('Motivo'), 'Ticket 4821: revisar las recetas')
    expect(open).toBeEnabled()
    await user.click(open)

    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/platform/support-access') && init?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ organization_id: 'ORG1', reason: 'Ticket 4821: revisar las recetas', minutes: 60 })
    expect(await screen.findByText(/Acceso abierto/)).toBeInTheDocument()
  })

  it('muestra el mensaje del servidor si no se pudo abrir', async () => {
    setup(undefined, 409)
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Motivo'), 'Ticket 4821: revisar las recetas')
    await user.click(screen.getByRole('button', { name: 'Abrir acceso de solo lectura' }))

    expect(await screen.findByText('Ya tienes un acceso de soporte vigente.')).toBeInTheDocument()
  })

  it('si ya tiene un acceso vigente, no deja abrir otro', async () => {
    setup(
      makeSession({
        is_platform_admin: true,
        organization: null,
        permissions: ['platform.support.break_glass'],
        support_access: { id: 'G1', organization_id: 'ORG1', organization_name: 'Veterinaria Demo', reason: 'x', expires_at: new Date(Date.now() + 3_600_000).toISOString() },
      }),
    )

    expect(await screen.findByText(/Ya tienes un acceso vigente a Veterinaria Demo/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abrir acceso de solo lectura' })).not.toBeInTheDocument()
  })
})
