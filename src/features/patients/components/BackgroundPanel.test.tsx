import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import type { Allergy, HistoryItem, Patient } from '../api'
import { PatientDetail } from './PatientDetail'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const problem = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify({ title: 'Error', status, ...body }), { status, headers: { 'Content-Type': 'application/problem+json' } })

const PATIENT = {
  id: 'P1', code: 'PAC-000001', name: 'Max', species: 'dog', breed: null, sex: null, age: '3 años', status: 'active', microchip: null, tattoo: null, color: null, notes: null,
  reproductive_status: null, birth_date: null, birth_precision: 'unknown', birth_estimated: false, death: null, owners: [], weights: [], lock_version: 4,
} as unknown as Patient

const common = { status: 'active', status_reason: null, confirmed_at: null, confirmed_by: null, created_by: { id: 'U1', name: 'Vera Vet' }, created_at: '2026-12-01T10:00:00Z', lock_version: 2 }
const PENICILINA = { ...common, id: 'A1', category: 'drug', substance: 'Penicilina', severity: 'severe', reaction: 'Urticaria', source: 'owner' } as Allergy
const CADERA = {
  ...common, id: 'H1', kind: 'surgical', title: 'Cirugía de cadera', detail: 'Operado en 2022', occurred_on: '2022-03-10', source: 'previous_vet',
  confirmed_at: '2026-12-02T10:00:00Z', confirmed_by: { id: 'U1', name: 'Vera Vet' },
} as HistoryItem

function setup(permissions: string[], background = { history: [CADERA], allergies: [PENICILINA] }, onWrite?: (url: string, method: string, body: Record<string, unknown>) => Response) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (url.includes('/catalogs/')) return json({ data: [{ code: 'dog', name: 'Perro' }] })
    if (url.endsWith('/background')) return json({ data: background })
    if (url.endsWith('/alerts')) return json({ data: [{ id: 'A1', origin: 'allergy', kind: 'allergy', severity: 'critical', title: 'Alergia: Penicilina', detail: null, lock_version: null }] })
    if (method !== 'GET') return onWrite?.(url, method, JSON.parse(String(init?.body))) ?? json({ data: {} }, method === 'POST' ? 201 : 200)
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PatientDetail patient={PATIENT} onEdit={() => undefined} onMerge={() => undefined} onClose={() => undefined} />
    </QueryClientProvider>,
  )
  return fetchMock
}

const writes = (mock: ReturnType<typeof setup>, method: string, part: string) => mock.mock.calls.filter(([url, init]) => init?.method === method && String(url).includes(part))
const bodyOf = (call: [string, RequestInit?]) => JSON.parse(String(call[1]?.body))

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

const VET = ['patients.patient.view', 'patients.background.view', 'patients.background.manage', 'patients.background.confirm']

describe('Antecedentes y alergias', () => {
  it('sin permiso clínico la ficha no ofrece la pestaña', async () => {
    setup(['patients.patient.view'])

    expect(await screen.findByRole('heading', { name: 'Max' })).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Antecedentes y alergias' })).not.toBeInTheDocument()
  })

  it('avisa las alergias vigentes en el resumen y las detalla en la pestaña con su confirmación', async () => {
    setup(VET)
    const user = userEvent.setup()

    expect(await screen.findByText('Alergia: Penicilina')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Antecedentes y alergias' }))

    expect(await screen.findByText('Urticaria')).toBeInTheDocument()
    expect(screen.getByText('Cirugía de cadera')).toBeInTheDocument()
    expect(screen.getByText(/Confirmado por Vera Vet/)).toBeInTheDocument()
    expect(screen.getByText(/Lo contó el titular · Sin confirmar/)).toBeInTheDocument()
  })

  it('registra una alergia y, si quien la registra puede confirmar, la deja verificada', async () => {
    const mock = setup(VET)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: 'Antecedentes y alergias' }))

    await user.click(await screen.findByRole('button', { name: 'Agregar alergia' }))
    const form = screen.getByRole('form', { name: 'Nueva alergia' })
    await user.type(within(form).getByLabelText('Medicamento o principio activo'), 'Amoxicilina')
    await user.click(within(form).getByRole('radio', { name: 'Riesgo de vida' }))
    await user.click(within(form).getByRole('switch', { name: 'Ya lo verifiqué' }))
    await user.click(within(form).getByRole('button', { name: 'Guardar alergia' }))

    await waitFor(() => expect(writes(mock, 'POST', '/patients/P1/allergies')).toHaveLength(1))
    expect(bodyOf(writes(mock, 'POST', '/patients/P1/allergies')[0] as [string, RequestInit])).toMatchObject({
      category: 'drug', substance: 'Amoxicilina', severity: 'life_threatening', source: 'owner', confirm: true,
    })
  })

  it('quien registra pero no confirma no ve el interruptor ni el botón Confirmar', async () => {
    setup(['patients.patient.view', 'patients.background.view', 'patients.background.manage'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: 'Antecedentes y alergias' }))
    await screen.findByText('Urticaria')

    expect(screen.queryByRole('button', { name: 'Confirmar' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Agregar antecedente' }))
    expect(screen.queryByRole('switch', { name: 'Ya lo verifiqué' })).not.toBeInTheDocument()
  })

  it('confirma un registro con su versión', async () => {
    const mock = setup(VET)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: 'Antecedentes y alergias' }))
    await screen.findByText('Urticaria')

    await user.click(screen.getByRole('button', { name: 'Confirmar' }))

    await waitFor(() => expect(writes(mock, 'POST', '/allergies/A1/confirm')).toHaveLength(1))
    expect(bodyOf(writes(mock, 'POST', '/allergies/A1/confirm')[0] as [string, RequestInit])).toEqual({ lock_version: 2 })
  })

  it('marcar un antecedente como error exige un motivo y no se borra', async () => {
    const mock = setup(VET)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: 'Antecedentes y alergias' }))
    const card = (await screen.findByText('Cirugía de cadera')).closest('li') as HTMLElement

    await user.click(within(card).getByRole('button', { name: 'Fue un error' }))
    const submit = within(card).getByRole('button', { name: 'Marcar como error' })
    expect(submit).toBeDisabled()
    await user.type(within(card).getByLabelText('¿Por qué se marca como error?'), 'Era de otro paciente')
    await user.click(submit)

    await waitFor(() => expect(writes(mock, 'PUT', '/history/H1')).toHaveLength(1))
    expect(bodyOf(writes(mock, 'PUT', '/history/H1')[0] as [string, RequestInit])).toMatchObject({
      kind: 'surgical', title: 'Cirugía de cadera', status: 'entered_in_error', status_reason: 'Era de otro paciente', lock_version: 2,
    })
  })

  it('un conflicto de versión avisa que otra persona cambió el registro', async () => {
    setup(VET, undefined, () => problem(409, { code: 'stale_record', detail: 'Conflicto' }))
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: 'Antecedentes y alergias' }))
    await screen.findByText('Urticaria')

    await user.click(screen.getAllByRole('button', { name: 'Marcar resuelto' })[0] as HTMLElement)

    expect(await screen.findByText(/Otra persona cambió este registro/)).toBeInTheDocument()
  })

  it('quien solo consulta ve todo sin acciones', async () => {
    setup(['patients.patient.view', 'patients.background.view'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: 'Antecedentes y alergias' }))
    await screen.findByText('Urticaria')

    expect(screen.queryByRole('button', { name: 'Agregar alergia' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Marcar resuelto' })).not.toBeInTheDocument()
  })

  it('lo resuelto y lo corregido quedan ocultos hasta pedirlos', async () => {
    const resuelta = { ...PENICILINA, id: 'A2', substance: 'Ibuprofeno', status: 'resolved' } as Allergy
    setup(VET, { history: [], allergies: [PENICILINA, resuelta] })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('tab', { name: 'Antecedentes y alergias' }))
    await screen.findByText('Penicilina')

    expect(screen.queryByText('Ibuprofeno')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ver resueltos y corregidos (1)' }))
    expect(screen.getByText('Ibuprofeno')).toBeInTheDocument()
  })

  it('al guardar una alergia se vuelven a pedir las alertas del paciente', async () => {
    const mock = setup(VET)
    const user = userEvent.setup()
    await screen.findByText('Alergia: Penicilina')
    const pedidas = () => mock.mock.calls.filter(([url, init]) => String(url).endsWith('/alerts') && (init?.method ?? 'GET') === 'GET').length
    const antes = pedidas()

    await user.click(screen.getByRole('tab', { name: 'Antecedentes y alergias' }))
    await user.click(await screen.findByRole('button', { name: 'Agregar alergia' }))
    const form = screen.getByRole('form', { name: 'Nueva alergia' })
    await user.type(within(form).getByLabelText('Medicamento o principio activo'), 'Amoxicilina')
    await user.click(within(form).getByRole('button', { name: 'Guardar alergia' }))

    await waitFor(() => expect(pedidas()).toBeGreaterThan(antes))
  })
})
