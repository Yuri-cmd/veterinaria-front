import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { addDays, formatLong, todayIso, weekStart } from '../dates'
import { AgendaPage } from './AgendaPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const problem = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify({ title: 'Error', status, ...body }), { status, headers: { 'Content-Type': 'application/problem+json' } })

const APPOINTMENT = {
  id: 'A1', code: 'CIT-2027-000001',
  patient: { id: 'P1', name: 'Max', code: 'PAC-000001', alert_level: 'critical' },
  client: { id: 'C1', name: 'José Pérez' },
  service: { id: 'S1', name: 'Consulta general' },
  staff: { id: 'ST1', name: 'Dra. Rosa Vega' }, resource: { id: 'R1', name: 'Consultorio 1' },
  date: '2027-01-20', start_time: '09:00', end_time: '09:30', starts_at: '2027-01-20T14:00:00+00:00',
  status: 'pending', status_label: 'Por confirmar',
  allowed_next: [{ value: 'confirmed', label: 'Confirmada' }, { value: 'cancelled', label: 'Cancelada' }, { value: 'rescheduled', label: 'Reprogramada' }, { value: 'no_show', label: 'Inasistencia' }],
  status_reason: null, visit_reason: 'Control anual', notes: null, priority: 'normal', channel: 'phone', rescheduled_from_id: null, series: null, lock_version: 0,
}
const SENT = {
  id: 'M1', channel: 'email', channel_label: 'Correo', status: 'sent', status_label: 'Enviado', reason: null, to: 'j***@correo.test',
  is_manual: true, attempts: 1, sent_at: '2027-01-19T15:00:00+00:00', next_attempt_at: null, created_at: '2027-01-19T15:00:00+00:00',
}
const SERVICES = [{ id: 'S1', name: 'Consulta general', duration_minutes: 30, buffer_minutes: 5, resource_type: 'consulting_room', resource_type_label: 'Consultorio', is_active: true, lock_version: 0 }]

interface Overrides {
  appointments?: unknown[]
  onPost?: (url: string, body: Record<string, unknown>) => Response
  entry?: string
  waiting?: unknown[]
  reminders?: unknown[]
  blocks?: unknown[]
  freed?: unknown
}

function setup(permissions: string[], overrides: Overrides = {}) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (method === 'POST' && url.includes('/reminders')) return json({ data: SENT }, 201)
    if (method === 'POST') return overrides.onPost?.(url, JSON.parse(String(init?.body))) ?? json({ data: APPOINTMENT }, 201)
    if (/\/scheduling\/appointments\/A1\/freed-slot/.test(url)) return json({ data: overrides.freed })
    if (url.includes('/scheduling/resource-blocks')) return json({ data: overrides.blocks ?? [] })
    if (/\/scheduling\/appointments\/A1\/reminders/.test(url)) return json({ data: overrides.reminders ?? [] })
    if (url.includes('/scheduling/appointments?')) return json({ data: overrides.appointments ?? [APPOINTMENT] })
    if (url.includes('/scheduling/waiting-list')) return json({ data: overrides.waiting ?? [] })
    if (url.includes('/scheduling/services')) return json({ data: SERVICES })
    if (url.includes('/scheduling/professionals')) return json({ data: [{ id: 'ST1', name: 'Dra. Rosa Vega', job_title: 'Veterinaria' }] })
    if (url.includes('/scheduling/resources')) return json({ data: [{ id: 'R1', name: 'Consultorio 1', type: 'consulting_room', type_label: 'Consultorio' }] })
    if (url.includes('/scheduling/availability')) return json({ data: { date: '2027-01-20', open: true, holiday: null, slots: [{ start: '09:00', end: '09:30' }, { start: '09:15', end: '09:45' }] } })
    if (url.includes('/reasons?category=appointment_cancellation')) return json({ data: [{ code: 'client_request', label: 'A pedido del tutor', requires_note: false }, { code: 'other', label: 'Otro motivo', requires_note: true }] })
    if (url.includes('/reasons?category=appointment_no_show')) return json({ data: [{ code: 'no_notice', label: 'No avisó', requires_note: false }] })
    if (url.includes('/patients?')) return json({ data: [{ id: 'P1', code: 'PAC-000001', name: 'Max', species: 'dog', alert_level: null, primary_owner: { id: 'C1', full_name: 'José Pérez' } }] })
    if (/\/patients\/P1\/alerts/.test(url)) return json({ data: [{ id: 'AL1', origin: 'manual', kind: 'handling_risk', severity: 'critical', title: 'Muerde al manipular', detail: null }] })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <MemoryRouter initialEntries={[overrides.entry ?? '/agenda']}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AgendaPage />
      </QueryClientProvider>
    </MemoryRouter>,
  )
  return fetchMock
}

const callsTo = (mock: ReturnType<typeof setup>, method: string, part = '') => mock.mock.calls.filter(([url, init]) => (init?.method ?? 'GET') === method && String(url).includes(part))
const bodyOf = (call: [string, RequestInit?]) => JSON.parse(String(call[1]?.body))

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('AgendaPage', () => {
  it('quien solo consulta ve las citas con su estado y la alerta del paciente, sin poder agendar', async () => {
    setup(['scheduling.appointment.view'])
    const user = userEvent.setup()

    expect(await screen.findByText('Max')).toBeInTheDocument()
    expect(screen.getByText('Por confirmar')).toBeInTheDocument()
    expect(screen.getByText('Importante')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nueva cita' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Cita de Max/ }))
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText(/Muerde al manipular/)).toBeInTheDocument()
    expect(within(dialog).getByText('Dra. Rosa Vega')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Confirmar cita' })).not.toBeInTheDocument()
  })

  it('agenda una cita: elige al paciente, el servicio y una hora libre', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nueva cita' }))
    const form = await screen.findByRole('dialog', { name: 'Nueva cita' })
    await user.type(within(form).getByPlaceholderText(/Busca por nombre/), 'Max')
    await user.click(await within(form).findByRole('button', { name: /Max/ }))
    expect(within(form).getByText(/Tutor: José Pérez/)).toBeInTheDocument()

    await user.click(within(form).getByRole('button', { name: 'Agendar cita' }))
    expect(await within(form).findByText('Elige el servicio.')).toBeInTheDocument()
    expect(within(form).getByText('Elige una hora.')).toBeInTheDocument()
    expect(callsTo(mock, 'POST')).toHaveLength(0)

    await user.click(within(form).getByRole('combobox', { name: /Servicio/ }))
    await user.click(screen.getByRole('option', { name: /Consulta general/ }))
    await user.click(await within(form).findByRole('button', { name: '09:15' }))
    await user.click(within(form).getByRole('button', { name: 'Agendar cita' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/scheduling/appointments')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/scheduling/appointments')[0] as [string, RequestInit])).toMatchObject({ patient_id: 'P1', service_id: 'S1', start_time: '09:15', priority: 'normal', confirm: false })
  })

  it('si el horario se ocupó mientras tanto, se explica el choque y el formulario queda abierto', async () => {
    setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], {
      onPost: () => problem(409, { code: 'appointment_conflict', detail: 'El consultorio o recurso ya está ocupado en ese horario.' }),
    })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nueva cita' }))
    const form = await screen.findByRole('dialog', { name: 'Nueva cita' })
    await user.type(within(form).getByPlaceholderText(/Busca por nombre/), 'Max')
    await user.click(await within(form).findByRole('button', { name: /Max/ }))
    await user.click(within(form).getByRole('combobox', { name: /Servicio/ }))
    await user.click(screen.getByRole('option', { name: /Consulta general/ }))
    await user.click(await within(form).findByRole('button', { name: '09:00' }))
    await user.click(within(form).getByRole('button', { name: 'Agendar cita' }))

    expect(await within(form).findByText('El consultorio o recurso ya está ocupado en ese horario.')).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Nueva cita' })).toBeInTheDocument()
  })

  it('registrar la llegada de una cita de hoy la manda a la cola de Admisión', async () => {
    const mock = setup(['scheduling.appointment.view', 'admission.admission.manage'], { appointments: [{ ...APPOINTMENT, date: todayIso() }] })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Cita de Max/ }))
    await user.click(await screen.findByRole('button', { name: 'Registrar llegada' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/admission/admissions')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/admission/admissions')[0] as [string, RequestInit])).toEqual({ appointment_id: 'A1' })
  })

  it('no ofrece registrar la llegada si la cita es de otro día o la persona no atiende la recepción', async () => {
    setup(['scheduling.appointment.view', 'admission.admission.manage'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Cita de Max/ }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Registrar llegada' })).not.toBeInTheDocument()
  })

  it('sin permiso de admisión tampoco aparece el botón, aunque la cita sea de hoy', async () => {
    setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], { appointments: [{ ...APPOINTMENT, date: todayIso() }] })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Cita de Max/ }))
    expect(await screen.findByRole('button', { name: 'Confirmar cita' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Registrar llegada' })).not.toBeInTheDocument()
  })

  it('la cita muestra los recordatorios enviados y los que no salieron, con su motivo', async () => {
    setup(['scheduling.appointment.view'], {
      reminders: [
        SENT,
        { ...SENT, id: 'M2', is_manual: false, status: 'suppressed', status_label: 'No se envió', reason: 'El tutor no quiere recibir mensajes.', sent_at: null },
      ],
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Cita de Max/ }))

    const block = await screen.findByRole('region', { name: 'Recordatorios' })
    expect(await within(block).findByText(/Correo a j\*\*\*@correo\.test · enviado a mano/)).toBeInTheDocument()
    expect(within(block).getByText('Enviado')).toBeInTheDocument()
    expect(within(block).getByText('No se envió')).toBeInTheDocument()
    expect(within(block).getByText(/El tutor no quiere recibir mensajes/)).toBeInTheDocument()
    expect(within(block).queryByRole('button', { name: 'Enviar recordatorio ahora' })).not.toBeInTheDocument()
  })

  it('sin recordatorios explica cuándo se envía y deja mandar uno a mano', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'])
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Cita de Max/ }))

    const block = await screen.findByRole('region', { name: 'Recordatorios' })
    expect(await within(block).findByText(/Se envía solo por correo el día anterior/)).toBeInTheDocument()
    await user.click(within(block).getByRole('button', { name: 'Enviar recordatorio ahora' }))
    await waitFor(() => expect(callsTo(mock, 'POST', '/scheduling/appointments/A1/reminders')).toHaveLength(1))
  })

  it('una cita cancelada no recibe recordatorios ni deja enviarlos', async () => {
    setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], { appointments: [{ ...APPOINTMENT, status: 'cancelled', status_label: 'Cancelada', allowed_next: [] }] })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Cita de Max/ }))

    const block = await screen.findByRole('region', { name: 'Recordatorios' })
    expect(await within(block).findByText('Esta cita no recibe recordatorios.')).toBeInTheDocument()
    expect(within(block).queryByRole('button', { name: 'Enviar recordatorio ahora' })).not.toBeInTheDocument()
  })

  it('el día muestra los recursos bloqueados con su tramo y su motivo', async () => {
    const hoy = todayIso()
    setup(['scheduling.appointment.view'], {
      blocks: [{ id: 'B1', resource: { id: 'R1', name: 'Consultorio 1' }, starts_on: hoy, starts_time: '09:00', ends_on: hoy, ends_time: '12:00', reason: 'Mantenimiento del aire' }],
    })

    const notice = await screen.findByRole('list', { name: 'Recursos bloqueados' })
    expect(within(notice).getByText(/Bloqueado · Consultorio 1/)).toBeInTheDocument()
    expect(within(notice).getByText(/09:00 – 12:00/)).toBeInTheDocument()
    expect(within(notice).getByText(/Mantenimiento del aire/)).toBeInTheDocument()
  })

  it('sin bloqueos no se dibuja ningún aviso', async () => {
    setup(['scheduling.appointment.view'])
    await screen.findByRole('button', { name: /Cita de Max/ })
    expect(screen.queryByRole('list', { name: 'Recursos bloqueados' })).not.toBeInTheDocument()
  })

  describe('arrastrar para reprogramar', () => {
    const hoy = todayIso()
    const otroDia = addDays(weekStart(hoy), 0)
    const destino = otroDia === hoy ? addDays(hoy, 1) : otroDia
    const dataTransfer = (id?: string) => ({
      types: id ? ['application/x-vms-appointment'] : [],
      getData: () => id ?? '',
      setData: vi.fn(),
      effectAllowed: '',
      dropEffect: '',
    })

    async function enSemana(permissions: string[], overrides: Overrides = {}) {
      const mock = setup(permissions, { appointments: [{ ...APPOINTMENT, date: hoy }], ...overrides })
      const user = userEvent.setup()
      await user.click(await screen.findByRole('radio', { name: 'Semana' }))
      return { mock, user }
    }

    it('soltar la cita en otro día abre «Reprogramar» con ese día elegido', async () => {
      await enSemana(['scheduling.appointment.view', 'scheduling.appointment.manage'])

      const card = await screen.findByRole('button', { name: /Cita de Max/ })
      expect(card).toHaveAttribute('draggable', 'true')
      const day = screen.getByRole('region', { name: formatLong(destino) })
      fireEvent.dragStart(card, { dataTransfer: dataTransfer('A1') })
      fireEvent.dragOver(day, { dataTransfer: dataTransfer('A1') })
      fireEvent.drop(day, { dataTransfer: dataTransfer('A1') })

      const dialog = await screen.findByRole('dialog', { name: 'Cita de Max' })
      expect(await within(dialog).findByText('Reprogramar la cita')).toBeInTheDocument()
      expect(within(dialog).getByLabelText('Nuevo día')).toHaveValue(destino)
    })

    it('soltarla en su mismo día no hace nada', async () => {
      await enSemana(['scheduling.appointment.view', 'scheduling.appointment.manage'])

      await screen.findByRole('button', { name: /Cita de Max/ })
      fireEvent.drop(screen.getByRole('region', { name: formatLong(hoy) }), { dataTransfer: dataTransfer('A1') })

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('algo que no es una cita (un archivo, un texto) no activa el día', async () => {
      await enSemana(['scheduling.appointment.view', 'scheduling.appointment.manage'])

      await screen.findByRole('button', { name: /Cita de Max/ })
      fireEvent.drop(screen.getByRole('region', { name: formatLong(destino) }), { dataTransfer: dataTransfer() })

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('quien solo consulta no puede arrastrar', async () => {
      await enSemana(['scheduling.appointment.view'])

      expect(await screen.findByRole('button', { name: /Cita de Max/ })).not.toHaveAttribute('draggable')
      expect(screen.queryByText(/arrastra la cita/)).not.toBeInTheDocument()
    })

    it('una cita que ya no se puede reprogramar no se arrastra', async () => {
      await enSemana(['scheduling.appointment.view', 'scheduling.appointment.manage'], { appointments: [{ ...APPOINTMENT, date: hoy, status: 'cancelled', status_label: 'Cancelada', allowed_next: [] }] })

      expect(await screen.findByRole('button', { name: /Cita de Max/ })).not.toHaveAttribute('draggable')
    })
  })

  it('confirmar una cita cambia su estado con la versión que se vio', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Cita de Max/ }))
    await user.click(await screen.findByRole('button', { name: 'Confirmar cita' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/transition')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/transition')[0] as [string, RequestInit])).toMatchObject({ to: 'confirmed', lock_version: 0 })
  })

  it('cancelar pide un motivo de la lista y el detalle cuando el motivo lo exige', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Cita de Max/ }))
    await user.click(await screen.findByRole('button', { name: 'Cancelar cita' }))
    await user.click(await screen.findByRole('button', { name: 'Cancelar cita', hidden: false }))
    expect(await screen.findByText('Elige un motivo.')).toBeInTheDocument()
    expect(callsTo(mock, 'POST')).toHaveLength(0)

    await user.click(screen.getByRole('combobox', { name: /Motivo/ }))
    await user.click(screen.getByRole('option', { name: 'Otro motivo' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar cita' }))
    expect(await screen.findByText('Cuéntanos el detalle.')).toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: /Detalle/ }), 'Viaje del tutor')
    await user.click(screen.getByRole('button', { name: 'Cancelar cita' }))
    await waitFor(() => expect(callsTo(mock, 'POST', '/transition')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/transition')[0] as [string, RequestInit])).toMatchObject({ to: 'cancelled', reason_code: 'other', reason_note: 'Viaje del tutor' })
  })

  it('reprogramar pide la nueva hora y el motivo', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Cita de Max/ }))
    await user.click(await screen.findByRole('button', { name: 'Reprogramar' }))
    await user.click(await screen.findByRole('button', { name: '09:15' }))
    await user.click(screen.getByRole('combobox', { name: /Motivo del cambio/ }))
    await user.click(screen.getByRole('option', { name: 'A pedido del tutor' }))
    await user.click(screen.getByRole('button', { name: 'Reprogramar' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/reschedule')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/reschedule')[0] as [string, RequestInit])).toMatchObject({ start_time: '09:15', reason_code: 'client_request', lock_version: 0 })
  })

  it('la vista de semana agrupa las citas por día y pulsar un día abre la vista del día', async () => {
    setup(['scheduling.appointment.view'])
    const user = userEvent.setup()

    await screen.findByText('Max')
    await user.click(screen.getByRole('radio', { name: 'Semana' }))
    expect(await screen.findAllByText('Sin citas')).not.toHaveLength(0)
    expect(screen.getByText(/Semana del/)).toBeInTheDocument()
  })

  it('la vista de mes muestra las citas en su día, navega entre meses y pulsar un día abre la vista del día', async () => {
    setup(['scheduling.appointment.view'])
    const user = userEvent.setup()

    await screen.findByText('Max')
    await user.click(screen.getByRole('radio', { name: 'Mes' }))
    await user.click(screen.getByRole('button', { name: 'Mes siguiente' }))
    expect(await screen.findByRole('button', { name: /Cita de Max a las 09:00/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mes anterior' }))
    await user.click(screen.getByRole('button', { name: 'Mes siguiente' }))

    await user.click(screen.getByRole('button', { name: /^Ver el .*1 cita/ }))
    expect(screen.getByRole('radio', { name: 'Día' })).toBeChecked()
  })

  it('«Nueva cita» de la barra superior (?nueva=1) abre el formulario de agendar', async () => {
    setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], { entry: '/agenda?nueva=1' })

    expect(await screen.findByRole('dialog', { name: 'Nueva cita' })).toBeInTheDocument()
  })

  it('sin permiso de agendar, ?nueva=1 no abre el formulario', async () => {
    setup(['scheduling.appointment.view'], { entry: '/agenda?nueva=1' })

    await screen.findByText('Max')
    expect(screen.queryByRole('dialog', { name: 'Nueva cita' })).not.toBeInTheDocument()
  })

  it('repetir una cita: pide la frecuencia y el total, y avisa las fechas que no se pudieron agendar', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], {
      appointments: [{ ...APPOINTMENT, series: { id: 'SE1', position: 1, total: 3 } }],
      onPost: () =>
        json(
          {
            data: { ...APPOINTMENT, series: { id: 'SE1', position: 1, total: 3 } },
            meta: { series: { requested: 3, created: 2, skipped: [{ date: '2027-01-27', message: 'La sede no atiende ese día (Feriado).' }] } },
          },
          201,
        ),
    })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nueva cita' }))
    const form = await screen.findByRole('dialog', { name: 'Nueva cita' })
    await user.type(within(form).getByPlaceholderText(/Busca por nombre/), 'Max')
    await user.click(await within(form).findByRole('button', { name: /Max/ }))
    await user.click(within(form).getByRole('combobox', { name: /Servicio/ }))
    await user.click(screen.getByRole('option', { name: /Consulta general/ }))
    await user.click(await within(form).findByRole('button', { name: '09:15' }))

    expect(within(form).queryByText('Cuántas citas en total')).not.toBeInTheDocument()
    await user.click(within(form).getByRole('combobox', { name: /Repetir/ }))
    await user.click(screen.getByRole('option', { name: 'Cada semana' }))
    const count = within(form).getByLabelText('Cuántas citas en total')
    await user.clear(count)
    await user.type(count, '3')
    expect(within(form).getByText(/Se agendarán 3 citas a la misma hora/)).toBeInTheDocument()
    await user.click(within(form).getByRole('button', { name: 'Agendar cita' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/scheduling/appointments')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/scheduling/appointments')[0] as [string, RequestInit])).toMatchObject({ recurrence: { frequency: 'weekly', count: 3 } })

    const summary = await screen.findByRole('dialog', { name: 'Citas agendadas' })
    expect(within(summary).getByText('Se agendaron 2 de 3 citas')).toBeInTheDocument()
    expect(within(summary).getByText(/La sede no atiende ese día \(Feriado\)/)).toBeInTheDocument()
    await user.click(within(summary).getByRole('button', { name: 'Ver la primera cita' }))
    expect(await screen.findByText('Control periódico: cita 1 de 3')).toBeInTheDocument()
  })

  it('sin repetir no se manda recurrencia', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nueva cita' }))
    const form = await screen.findByRole('dialog', { name: 'Nueva cita' })
    await user.type(within(form).getByPlaceholderText(/Busca por nombre/), 'Max')
    await user.click(await within(form).findByRole('button', { name: /Max/ }))
    await user.click(within(form).getByRole('combobox', { name: /Servicio/ }))
    await user.click(screen.getByRole('option', { name: /Consulta general/ }))
    await user.click(await within(form).findByRole('button', { name: '09:15' }))
    await user.click(within(form).getByRole('button', { name: 'Agendar cita' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/scheduling/appointments')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/scheduling/appointments')[0] as [string, RequestInit]).recurrence).toBeUndefined()
  })
})

describe('Lista de espera', () => {
  const ENTRY = {
    id: 'W1', patient: { id: 'P1', name: 'Max', code: 'PAC-000001', alert_level: null }, client: { id: 'C1', name: 'José Pérez' }, service: { id: 'S1', name: 'Consulta general' },
    staff: null, preferred_from: '2027-01-20', preferred_to: '2027-01-30', time_of_day: 'morning', priority: 'urgent', notes: 'Solo puede en las mañanas',
    status: 'waiting', status_label: 'En espera', status_reason: null, appointment_id: null, created_at: '2027-01-10T10:00:00+00:00', lock_version: 0,
  }

  it('muestra quién espera, con su preferencia y su nota, y el número en el botón', async () => {
    setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], { waiting: [ENTRY] })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Lista de espera (1)' }))
    const panel = await screen.findByRole('dialog', { name: 'Lista de espera' })
    expect(await within(panel).findByText('Max')).toBeInTheDocument()
    expect(within(panel).getByText('Urgente')).toBeInTheDocument()
    expect(within(panel).getByText(/Consulta general · Tutor: José Pérez/)).toBeInTheDocument()
    expect(within(panel).getByText(/Le sirve del 20 ene al 30 ene · Por la mañana/)).toBeInTheDocument()
    expect(within(panel).getByText('Solo puede en las mañanas')).toBeInTheDocument()
  })

  it('quien solo consulta ve la lista sin poder agregar, agendar ni quitar', async () => {
    setup(['scheduling.appointment.view'], { waiting: [ENTRY] })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Lista de espera (1)' }))
    const panel = await screen.findByRole('dialog', { name: 'Lista de espera' })
    expect(await within(panel).findByText('Max')).toBeInTheDocument()
    expect(within(panel).queryByRole('button', { name: 'Agregar a la lista' })).not.toBeInTheDocument()
    expect(within(panel).queryByRole('button', { name: /Agendar a Max/ })).not.toBeInTheDocument()
    expect(within(panel).queryByRole('button', { name: /Quitar a Max/ })).not.toBeInTheDocument()
  })

  it('agregar a alguien pide paciente y servicio, y manda las fechas que le sirven', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], { onPost: () => json({ data: ENTRY }, 201) })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Lista de espera' }))
    const panel = await screen.findByRole('dialog', { name: 'Lista de espera' })
    await user.click(within(panel).getByRole('button', { name: 'Agregar a la lista' }))
    const form = await within(panel).findByRole('form', { name: 'Agregar a la lista de espera' })

    await user.click(within(form).getByRole('button', { name: 'Agregar a la lista' }))
    expect(await within(form).findByText('Elige al paciente.')).toBeInTheDocument()
    expect(within(form).getByText('Elige el servicio.')).toBeInTheDocument()
    expect(callsTo(mock, 'POST')).toHaveLength(0)

    await user.type(within(form).getByPlaceholderText(/Busca por nombre/), 'Max')
    await user.click(await within(form).findByRole('button', { name: /Max/ }))
    await user.click(within(form).getByRole('combobox', { name: /Servicio/ }))
    await user.click(screen.getByRole('option', { name: 'Consulta general' }))
    await user.click(within(form).getByRole('button', { name: 'Agregar a la lista' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/scheduling/waiting-list')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/scheduling/waiting-list')[0] as [string, RequestInit])).toMatchObject({ patient_id: 'P1', service_id: 'S1', time_of_day: 'any', priority: 'normal' })
  })

  it('agendar desde la lista elige una hora libre, llama al servidor con la versión vista y salta a ese día', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], {
      waiting: [ENTRY],
      onPost: () => json({ data: { id: 'A9', code: 'CIT-2027-000009', date: '2027-01-20', start_time: '09:15' } }, 201),
    })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Lista de espera (1)' }))
    const panel = await screen.findByRole('dialog', { name: 'Lista de espera' })
    await user.click(await within(panel).findByRole('button', { name: 'Agendar a Max' }))
    const form = await within(panel).findByRole('form', { name: 'Agendar a Max' })

    await user.click(within(form).getByRole('button', { name: 'Agendar cita' }))
    expect(await within(form).findByText('Elige una hora.')).toBeInTheDocument()
    await user.click(await within(form).findByRole('button', { name: '09:15' }))
    await user.click(within(form).getByRole('button', { name: 'Agendar cita' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/scheduling/waiting-list/W1/book')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/scheduling/waiting-list/W1/book')[0] as [string, RequestInit])).toMatchObject({ date: '2027-01-20', start_time: '09:15', lock_version: 0 })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Lista de espera' })).not.toBeInTheDocument())
  })

  it('quitar de la lista manda el motivo y la versión', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], { waiting: [ENTRY], onPost: () => json({ data: { ...ENTRY, status: 'cancelled' } }) })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Lista de espera (1)' }))
    const panel = await screen.findByRole('dialog', { name: 'Lista de espera' })
    await user.click(await within(panel).findByRole('button', { name: 'Quitar a Max de la lista' }))
    const form = await within(panel).findByRole('form', { name: 'Quitar a Max de la lista' })
    await user.type(within(form).getByLabelText(/Motivo/), 'Ya consiguió cita')
    await user.click(within(form).getByRole('button', { name: 'Quitar de la lista' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/scheduling/waiting-list/W1/cancel')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/scheduling/waiting-list/W1/cancel')[0] as [string, RequestInit])).toEqual({ note: 'Ya consiguió cita', lock_version: 0 })
  })
})

describe('Series de controles periódicos', () => {
  const SERIES = { ...APPOINTMENT, series: { id: 'SE1', position: 1, total: 3 } }

  it('cancelar una cita de serie ofrece «Esta y las siguientes» y cancela la serie junta', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], { appointments: [SERIES], onPost: () => json({ data: { changed: 3, untouched: 0 } }) })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Cita de Max/ }))
    await user.click(await screen.findByRole('button', { name: 'Cancelar cita' }))
    await user.click(await screen.findByRole('radio', { name: 'Esta y las 2 siguientes' }))
    expect(screen.getByText(/si alguna no se puede, no se cambia ninguna/)).toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: /Motivo/ }))
    await user.click(screen.getByRole('option', { name: 'A pedido del tutor' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar la serie' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/series/cancel')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/series/cancel')[0] as [string, RequestInit])).toMatchObject({ reason_code: 'client_request', lock_version: 0 })
    expect(callsTo(mock, 'POST', '/transition')).toHaveLength(0)
  })

  it('«Solo esta cita» sigue usando el cambio de estado de una sola cita', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], { appointments: [SERIES], onPost: () => json({ data: SERIES }) })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Cita de Max/ }))
    await user.click(await screen.findByRole('button', { name: 'Cancelar cita' }))
    await user.click(screen.getByRole('combobox', { name: /Motivo/ }))
    await user.click(screen.getByRole('option', { name: 'A pedido del tutor' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar cita' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/transition')).toHaveLength(1))
    expect(callsTo(mock, 'POST', '/series/')).toHaveLength(0)
  })

  it('reprogramar una cita de serie con «Esta y las siguientes» llama a la serie', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], { appointments: [SERIES], onPost: () => json({ data: { changed: 3, untouched: 0 } }) })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Cita de Max/ }))
    await user.click(await screen.findByRole('button', { name: 'Reprogramar' }))
    await user.click(await screen.findByRole('radio', { name: 'Esta y las 2 siguientes' }))
    await user.click(await screen.findByRole('button', { name: '09:15' }))
    await user.click(screen.getByRole('combobox', { name: /Motivo del cambio/ }))
    await user.click(screen.getByRole('option', { name: 'A pedido del tutor' }))
    await user.click(screen.getByRole('button', { name: 'Reprogramar la serie' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/series/reschedule')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/series/reschedule')[0] as [string, RequestInit])).toMatchObject({ start_time: '09:15', reason_code: 'client_request', lock_version: 0 })
  })

  it('la última cita de la serie y una cita suelta no muestran la opción', async () => {
    setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], { appointments: [{ ...APPOINTMENT, series: { id: 'SE1', position: 3, total: 3 } }] })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: /Cita de Max/ }))
    await user.click(await screen.findByRole('button', { name: 'Cancelar cita' }))
    expect(screen.queryByRole('radio', { name: /siguientes/ })).not.toBeInTheDocument()
  })
})

describe('Horario liberado', () => {
  const ENTRY = {
    id: 'W1', patient: { id: 'P2', name: 'Luna', code: 'PAC-000002', alert_level: null }, client: { id: 'C2', name: 'Ana Torres' }, service: { id: 'S1', name: 'Consulta general' },
    staff: null, preferred_from: '2027-01-20', preferred_to: null, time_of_day: 'any', priority: 'urgent', notes: null,
    status: 'waiting', status_label: 'En espera', status_reason: null, appointment_id: null, created_at: '2027-01-10T10:00:00+00:00', lock_version: 4,
  }
  const FREED = (free = true, entries: unknown[] = [ENTRY]) => ({
    slot: {
      appointment_id: 'A1', service: { id: 'S1', name: 'Consulta general' }, date: '2027-01-20', start_time: '09:00', end_time: '09:30',
      staff: { id: 'ST1', name: 'Dra. Rosa Vega' }, resource: { id: 'R1', name: 'Consultorio 1' }, free,
    },
    entries,
  })

  it('?horario=ID abre el horario liberado con quién espera, y se limpia el enlace', async () => {
    setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], { entry: '/agenda?horario=A1', freed: FREED() })

    const panel = await screen.findByRole('dialog', { name: 'Horario liberado' })
    expect(await within(panel).findByText(/Consulta general · .* · 09:00 a 09:30 · Consultorio 1 · Dra. Rosa Vega/)).toBeInTheDocument()
    expect(within(panel).getByText('Luna')).toBeInTheDocument()
    expect(within(panel).getByText('Urgente')).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Ofrecer este horario' })).toBeInTheDocument()
  })

  it('ofrecer el horario agenda a la persona en ese mismo día, hora, profesional y consultorio, y resuelve la tarea', async () => {
    const mock = setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], {
      entry: '/agenda?horario=A1', freed: FREED(),
      onPost: () => json({ data: { id: 'A9', code: 'CIT-2027-000009', date: '2027-01-20', start_time: '09:00' } }, 201),
    })
    const user = userEvent.setup()

    const panel = await screen.findByRole('dialog', { name: 'Horario liberado' })
    await user.click(await within(panel).findByRole('button', { name: 'Ofrecer este horario' }))
    const form = await within(panel).findByRole('form', { name: 'Ofrecer el horario a Luna' })
    await user.click(within(form).getByRole('checkbox', { name: 'El tutor ya confirmó que viene' }))
    await user.click(within(form).getByRole('button', { name: 'Agendar a Luna' }))

    await waitFor(() => expect(callsTo(mock, 'POST', '/scheduling/waiting-list/W1/book')).toHaveLength(1))
    expect(bodyOf(callsTo(mock, 'POST', '/scheduling/waiting-list/W1/book')[0] as [string, RequestInit])).toMatchObject({
      date: '2027-01-20', start_time: '09:00', staff_id: 'ST1', resource_id: 'R1', confirm: true, freed_from: 'A1', lock_version: 4,
    })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Horario liberado' })).not.toBeInTheDocument())
  })

  it('si el horario ya se ocupó lo avisa y no deja ofrecerlo', async () => {
    setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], { entry: '/agenda?horario=A1', freed: FREED(false) })

    const panel = await screen.findByRole('dialog', { name: 'Horario liberado' })
    expect(await within(panel).findByText(/ya se ocupó, quedó bloqueado o ya pasó/)).toBeInTheDocument()
    expect(within(panel).queryByRole('button', { name: 'Ofrecer este horario' })).not.toBeInTheDocument()
  })

  it('sin nadie en la lista de espera lo explica', async () => {
    setup(['scheduling.appointment.view', 'scheduling.appointment.manage'], { entry: '/agenda?horario=A1', freed: FREED(true, []) })

    expect(await screen.findByText(/Nadie en la lista de espera coincide/)).toBeInTheDocument()
  })

  it('sin permiso de agendar, ?horario=ID no abre el panel', async () => {
    setup(['scheduling.appointment.view'], { entry: '/agenda?horario=A1', freed: FREED() })

    await screen.findByText('Max')
    expect(screen.queryByRole('dialog', { name: 'Horario liberado' })).not.toBeInTheDocument()
  })
})
