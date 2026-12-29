import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeSession } from '../../../test/session'
import { TreatmentPlansSection } from './TreatmentPlansSection'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const PLAN = {
  id: 'T1', title: 'Reposo', instructions: null, starts_on: '2026-01-01', ends_on: null, next_control_on: null, status: 'in_progress', status_label: 'En curso',
  status_reason: null, transitions: ['finished', 'suspended'], prescription_id: null, prescription_code: null, prescription_status_label: null, prescription_medications: [], author: 'Dra. Sofía', lock_version: 3, events: [],
}

function setup(permissions: string[]) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if ((init?.method ?? 'GET') !== 'GET') return json({ data: PLAN })
    if (url.includes('/pharmacy/prescriptions')) return json({ data: [{ id: 'R1', code: 'REC-1', status: 'issued', items: [{ medication: { name: 'Amoxicilina' } }] }] })
    return json({ data: [PLAN] })
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TreatmentPlansSection patientId="P1" />
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe('TreatmentPlansSection', () => {
  it('suspender pide motivo y envía la versión que se vio', async () => {
    const mock = setup(['pharmacy.prescription.issue'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Suspender' }))
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    await user.type(screen.getByLabelText('Motivo'), 'Diarrea')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    const call = mock.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(call?.[0]).toContain('/pharmacy/treatment-plans/T1/status')
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ status: 'suspended', reason: 'Diarrea', lock_version: 3 })
  })

  it('enlaza una receta emitida al plan', async () => {
    const mock = setup(['pharmacy.prescription.issue'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    await user.click(await screen.findByRole('combobox', { name: 'Receta del plan' }))
    await user.click(screen.getByRole('option', { name: 'REC-1 · Amoxicilina' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    const call = mock.mock.calls.find(([, init]) => init?.method === 'PATCH')
    expect(JSON.parse(String(call?.[1]?.body))).toMatchObject({ prescription_id: 'R1', lock_version: 3 })
  })

  it('quien solo administra medicación anota seguimiento pero no cambia el plan', async () => {
    setup(['clinical.medication.administer'])

    expect(await screen.findByRole('button', { name: 'Anotar seguimiento' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Suspender' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Nuevo plan/ })).not.toBeInTheDocument()
  })
})
