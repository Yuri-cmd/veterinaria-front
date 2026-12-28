import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { deadline } from '../labels'
import { PrivacyPage } from './PrivacyPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const BASE = {
  id: 'S1', code: 'SOL-2027-000001', type: 'access', type_label: 'Acceso: saber qué datos tenemos', channel: 'in_person', received_on: '2027-01-04', due_on: '2027-02-01',
  days_left: 12, overdue: false, status: 'received', status_label: 'Recibida', client: { id: 'C1', name: 'José Pérez', document: '45678912' }, requester_name: null,
  detail: 'Quiere saber qué datos suyos tiene la clínica', identity_check: 'document_seen', resolution: null, resolved_at: null, resolved_by: null, created_at: '2027-01-04T15:00:00Z', lock_version: 0,
}
const VENCIDA = { ...BASE, id: 'S2', code: 'SOL-2027-000002', days_left: -3, overdue: true, due_on: '2027-01-20' }

function setup(permissions: string[], route = '/privacidad', onPost?: (url: string, body: Record<string, unknown>) => Response) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (method === 'POST') return onPost?.(url, JSON.parse(String(init?.body))) ?? json({ data: { ...BASE, status: 'in_review', status_label: 'En revisión', lock_version: 1 } })
    if (url.endsWith('/privacy-requests/types')) return json({ data: [{ code: 'access', name: 'Acceso: saber qué datos tenemos', term_days: 20 }, { code: 'rectification', name: 'Rectificación: corregir un dato', term_days: 10 }] })
    if (/\/privacy-requests\/S1$/.test(url)) return json({ data: BASE })
    if (url.includes('/privacy-requests?')) return json({ data: [BASE, VENCIDA], links: { next: null, prev: null } })
    if (url.includes('/clients?')) return json({ data: [{ id: 'C1', full_name: 'José Pérez', document_type: 'dni', document_number: '45678912', primary_phone: null }] })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[route]}>
        <PrivacyPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('deadline', () => {
  it('dice cuánto falta o cuánto se pasó, en días hábiles', () => {
    expect(deadline({ days_left: 12 })).toEqual({ text: 'Quedan 12 días hábiles', tone: 'neutral' })
    expect(deadline({ days_left: 2 })).toEqual({ text: 'Quedan 2 días hábiles', tone: 'warning' })
    expect(deadline({ days_left: 1 })?.text).toBe('Quedan 1 día hábil')
    expect(deadline({ days_left: 0 })).toEqual({ text: 'Vence hoy', tone: 'danger' })
    expect(deadline({ days_left: -3 })).toEqual({ text: 'Vencida hace 3 días hábiles', tone: 'danger' })
    expect(deadline({ days_left: null })).toBeNull()
  })
})

describe('PrivacyPage', () => {
  it('lista las solicitudes con su plazo y marca las vencidas', async () => {
    setup(['privacy.request.view'])

    const table = await screen.findByRole('table', { name: 'Solicitudes de datos personales' })
    expect(within(table).getByText('SOL-2027-000001')).toBeInTheDocument()
    expect(within(table).getByText('Quedan 12 días hábiles')).toBeInTheDocument()
    expect(within(table).getByText('Vencida hace 3 días hábiles')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nueva solicitud' })).not.toBeInTheDocument()
  })

  it('quien administra registra una solicitud y ve el plazo según el derecho', async () => {
    const posted: { body: Record<string, unknown> | null } = { body: null }
    setup(['privacy.request.view', 'privacy.request.manage'], '/privacidad', (_url, body) => {
      posted.body = body
      return json({ data: BASE }, 201)
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Nueva solicitud' }))
    const form = screen.getByRole('form', { name: 'Nueva solicitud de datos personales' })

    await user.click(within(form).getByRole('button', { name: 'Registrar solicitud' }))
    expect(within(form).getByText('Elige al cliente.')).toBeInTheDocument()
    expect(within(form).getByText(/al menos 10 letras/)).toBeInTheDocument()

    expect(await within(form).findByText('Hay que responderle en 20 días hábiles.')).toBeInTheDocument()
    await user.type(within(form).getByRole('searchbox'), 'José')
    await user.click(await within(form).findByRole('button', { name: /José Pérez/ }))
    await user.type(within(form).getByRole('textbox', { name: /Detalle de lo que pide/ }), 'Quiere saber qué datos suyos tiene la clínica')
    await user.click(within(form).getByRole('button', { name: 'Registrar solicitud' }))

    expect(await screen.findByRole('dialog', { name: 'Solicitud SOL-2027-000001' })).toBeInTheDocument()
    expect(posted.body).toMatchObject({ client_id: 'C1', type: 'access', channel: 'in_person', identity_check: 'document_seen' })
  })

  it('atender exige dejar por escrito qué se hizo', async () => {
    const posted: { body: Record<string, unknown> | null } = { body: null }
    setup(['privacy.request.view', 'privacy.request.manage'], '/privacidad?solicitud=S1', (_url, body) => {
      posted.body = body
      return json({ data: { ...BASE, status: 'fulfilled', status_label: 'Atendida', days_left: null, resolution: 'Se le entregó copia', lock_version: 1 } })
    })
    const user = userEvent.setup()
    const detail = await screen.findByRole('region', { name: 'Solicitud SOL-2027-000001' })

    await user.click(within(detail).getByRole('button', { name: 'Marcar como atendida' }))
    const form = screen.getByRole('form', { name: 'Marcar como atendida' })
    await user.type(within(form).getByRole('textbox'), 'Se le entregó copia de sus datos')
    await user.click(within(form).getByRole('button', { name: 'Marcar como atendida' }))

    await vi.waitFor(() => expect(posted.body).toMatchObject({ to: 'fulfilled', resolution: 'Se le entregó copia de sus datos', lock_version: 0 }))
  })

  it('quien solo consulta ve la solicitud sin botones para avanzarla', async () => {
    setup(['privacy.request.view'], '/privacidad?solicitud=S1')

    const detail = await screen.findByRole('region', { name: 'Solicitud SOL-2027-000001' })
    expect(within(detail).getByText('Quiere saber qué datos suyos tiene la clínica')).toBeInTheDocument()
    expect(within(detail).queryByRole('button', { name: 'Marcar como atendida' })).not.toBeInTheDocument()
    expect(within(detail).queryByRole('button', { name: 'Rechazar' })).not.toBeInTheDocument()
  })
})
