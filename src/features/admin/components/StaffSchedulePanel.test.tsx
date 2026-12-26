import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { StaffSchedulePanel } from './StaffSchedulePanel'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const SCHEDULE = {
  branches: [{ branch_id: 'B1', ranges: [{ weekday: 1, opens_at: '09:00', closes_at: '13:00' }] }],
  absences: [
    { id: 'A1', kind: 'vacation', kind_label: 'Vacaciones', starts_on: '2027-03-01', ends_on: '2027-03-05', starts_time: null, ends_time: null, note: null, status: 'active', cancel_reason: null },
  ],
  on_call: [{ id: 'G1', branch_id: 'B1', on_date: '2027-03-08', starts_time: '20:00', ends_time: '23:00', note: null, status: 'active' }],
}

function setup(permissions: string[], active = true) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (url.endsWith('/branches')) return json({ data: [{ id: 'B1', name: 'Sede Central', code: 'CENTRAL', address: null, status: 'active', lock_version: 0 }] })
    if (url.includes('/staff/S1/schedule') && method === 'GET') return json({ data: SCHEDULE })
    if (method === 'POST' || method === 'PUT') return json({ data: SCHEDULE }, 201)
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <StaffSchedulePanel staffId="S1" active={active} />
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('StaffSchedulePanel', () => {
  it('quien solo consulta ve el horario de la sede sin poder editarlo', async () => {
    setup(['staff.staff.view'])

    expect(await screen.findByText('Lunes')).toBeInTheDocument()
    expect(screen.getByText('09:00 – 13:00')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Guardar horario' })).not.toBeInTheDocument()
  })

  it('muestra las ausencias y permite cancelarlas con el permiso de gestión', async () => {
    const mock = setup(['staff.staff.view', 'staff.schedule.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('tab', { name: 'Ausencias' }))
    expect(screen.getByText(/Vacaciones · 01\/03\/2027 al 05\/03\/2027/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Cancelar vacaciones del 01\/03\/2027/ }))

    expect(mock.mock.calls.some(([url, init]) => String(url).endsWith('/staff/S1/absences/A1/cancel') && init?.method === 'POST')).toBe(true)
  })

  it('registra una ausencia por días', async () => {
    const mock = setup(['staff.staff.view', 'staff.schedule.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('tab', { name: 'Ausencias' }))
    const form = screen.getByRole('form', { name: 'Registrar ausencia' })
    await user.type(within(form).getByLabelText('Desde'), '2027-04-01')
    await user.type(within(form).getByLabelText('Hasta'), '2027-04-03')
    await user.click(within(form).getByRole('button', { name: 'Registrar ausencia' }))

    const call = mock.mock.calls.find(([url, init]) => String(url).endsWith('/staff/S1/absences') && init?.method === 'POST')
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ kind: 'vacation', starts_on: '2027-04-01', ends_on: '2027-04-03' })
  })

  it('registra una guardia y no ofrece acciones si la persona fue dada de baja', async () => {
    const mock = setup(['staff.staff.view', 'staff.schedule.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('tab', { name: 'Guardias' }))
    expect(screen.getByText(/08\/03\/2027 · 20:00 a 23:00 · Sede Central/)).toBeInTheDocument()
    const form = screen.getByRole('form', { name: 'Registrar guardia' })
    await user.type(within(form).getByLabelText('Día'), '2027-03-10')
    await user.type(within(form).getByLabelText('De'), '18:00')
    await user.type(within(form).getByLabelText('A'), '22:00')
    await user.click(within(form).getByRole('button', { name: 'Registrar guardia' }))

    const call = mock.mock.calls.find(([url, init]) => String(url).endsWith('/staff/S1/on-call') && init?.method === 'POST')
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ branch_id: 'B1', on_date: '2027-03-10', starts_time: '18:00', ends_time: '22:00' })
  })

  it('una persona dada de baja no tiene formularios', async () => {
    setup(['staff.staff.view', 'staff.schedule.manage'], false)
    const user = userEvent.setup()

    await user.click(await screen.findByRole('tab', { name: 'Ausencias' }))
    expect(screen.queryByRole('form', { name: 'Registrar ausencia' })).not.toBeInTheDocument()
  })
})
