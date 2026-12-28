import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeSession } from '../../../test/session'
import type { InboxAlert, InboxTask } from '../api'
import { InboxBell } from '../components/InboxBell'
import { InboxPage } from './InboxPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const task = (patch: Partial<InboxTask> = {}): InboxTask => ({
  id: 't1',
  type: 'demo',
  title: 'Llamar al tutor de Max',
  description: null,
  priority: 'urgent',
  status: 'open',
  assignee_user_id: null,
  assignee_role: 'receptionist',
  due_at: '2026-12-20T15:00:00.000000Z',
  overdue: true,
  subject_type: null,
  subject_id: null,
  completed_at: null,
  created_at: '2026-12-20T13:00:00.000000Z',
  lock_version: 3,
  ...patch,
})

const alert = (patch: Partial<InboxAlert> = {}): InboxAlert => ({
  id: 'a1',
  type: 'demo',
  source: 'demo',
  severity: 'critical',
  title: 'Stock crítico de ketamina',
  body: null,
  requires_ack: true,
  acknowledged: false,
  acknowledged_at: null,
  created_at: '2026-12-20T13:00:00.000000Z',
  ...patch,
})

type Handler = (url: string, init?: RequestInit) => Response | undefined

function setup(extra: Handler = () => undefined, tasks: InboxTask[] = [task()], alerts: InboxAlert[] = [alert()], permissions: string[] = []) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const handled = extra(url, init)
    if (handled) return handled
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (url.includes('/inbox/summary')) return json({ data: { pending_tasks: 2, overdue_tasks: 0, unacknowledged_alerts: 1 } })
    if (url.includes('/inbox/tasks?status=pending')) return json({ data: tasks })
    if (url.includes('/inbox/tasks?status=closed')) return json({ data: [task({ id: 't9', title: 'Tarea vieja', status: 'done', completed_at: '2026-12-19T10:00:00Z' })] })
    if (url.includes('/inbox/alerts')) return json({ data: alerts })
    if (init?.method === 'POST') return json({ data: {} })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)

  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <InboxBell />
        <InboxPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )

  return fetchMock
}

const posted = (fetchMock: ReturnType<typeof setup>, part: string) =>
  fetchMock.mock.calls.find(([url, init]) => String(url).includes(part) && init?.method === 'POST')

afterEach(() => vi.unstubAllGlobals())

describe('InboxPage', () => {
  it('muestra alertas y tareas con prioridad, rol y vencimiento', async () => {
    setup()

    expect(await screen.findByText('Stock crítico de ketamina')).toBeInTheDocument()
    expect(screen.getByText('Crítica')).toBeInTheDocument()
    expect(await screen.findByText('Llamar al tutor de Max')).toBeInTheDocument()
    expect(screen.getByText('Urgente')).toBeInTheDocument()
    expect(screen.getByText(/Para el rol Recepción/)).toBeInTheDocument()
    expect(screen.getByText(/Venció el/)).toBeInTheDocument()
  })

  it('la campana abre un resumen con "Ver todo" hacia la bandeja y se cierra con Escape', async () => {
    setup()

    const bell = await screen.findByRole('button', { name: 'Bandeja de trabajo: 3 pendientes' })
    await userEvent.click(bell)

    const panel = await screen.findByRole('dialog', { name: 'Resumen de la bandeja' })
    expect(within(panel).getByText('Crítica')).toBeInTheDocument()
    expect(await within(panel).findByText('Tarea vencida')).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Ver todo' })).toHaveAttribute('href', '/bandeja')

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('la tarea de un horario liberado ofrece abrirlo en la agenda, solo a quien agenda', async () => {
    const waitlist = task({ id: 't2', type: 'scheduling.waitlist', title: 'Se liberó un horario de Consulta general', subject_type: 'appointment', subject_id: 'A1' })
    setup(() => undefined, [waitlist], [], ['scheduling.appointment.manage'])

    expect(await screen.findByRole('link', { name: /Ofrecer el horario/ })).toHaveAttribute('href', '/agenda?horario=A1')
  })

  it('sin permiso de agendar la tarea de horario liberado no ofrece el enlace', async () => {
    const waitlist = task({ id: 't2', type: 'scheduling.waitlist', title: 'Se liberó un horario de Consulta general', subject_type: 'appointment', subject_id: 'A1' })
    setup(() => undefined, [waitlist])

    await screen.findByText('Se liberó un horario de Consulta general')
    expect(screen.queryByRole('link', { name: /Ofrecer el horario/ })).not.toBeInTheDocument()
  })

  it('tomar una tarea envía la versión que se vio', async () => {
    const fetchMock = setup()

    await userEvent.click(await screen.findByRole('button', { name: 'Tomar: Llamar al tutor de Max' }))

    await waitFor(() => expect(posted(fetchMock, '/inbox/tasks/t1/start')).toBeDefined())
    expect(JSON.parse(String(posted(fetchMock, '/inbox/tasks/t1/start')?.[1]?.body))).toEqual({ lock_version: 3 })
  })

  it('cancelar exige un motivo y lo envía', async () => {
    const fetchMock = setup()

    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar: Llamar al tutor de Max' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar tarea' }))
    expect(screen.getByText('Indica por qué se cancela la tarea.')).toBeInTheDocument()
    expect(posted(fetchMock, '/cancel')).toBeUndefined()

    await userEvent.type(screen.getByLabelText('Motivo de la cancelación'), 'El tutor ya llamó')
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar tarea' }))

    await waitFor(() => expect(posted(fetchMock, '/inbox/tasks/t1/cancel')).toBeDefined())
    expect(JSON.parse(String(posted(fetchMock, '/inbox/tasks/t1/cancel')?.[1]?.body))).toEqual({ lock_version: 3, note: 'El tutor ya llamó' })
  })

  it('un 409 avisa que otra persona actualizó la tarea', async () => {
    setup((url, init) =>
      init?.method === 'POST' && url.includes('/complete')
        ? json({ status: 409, code: 'stale_record', detail: 'Otra versión' }, 409)
        : undefined,
    )

    await userEvent.click(await screen.findByRole('button', { name: 'Marcar como hecha: Llamar al tutor de Max' }))

    expect(await screen.findByText('Otra persona ya actualizó esta tarea. La lista muestra su estado actual.')).toBeInTheDocument()
  })

  it('confirmar una alerta llama al acuse', async () => {
    const fetchMock = setup()

    await userEvent.click(await screen.findByRole('button', { name: 'Confirmar recepción: Stock crítico de ketamina' }))

    await waitFor(() => expect(posted(fetchMock, '/inbox/alerts/a1/acknowledge')).toBeDefined())
  })

  it('la pestaña Cerradas lista lo terminado y muestra vacíos claros', async () => {
    setup(undefined, [], [])

    expect(await screen.findByText('No tienes tareas pendientes.')).toBeInTheDocument()
    expect(await screen.findByText('No tienes alertas.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('tab', { name: 'Cerradas' }))
    expect(await screen.findByText('Tarea vieja')).toBeInTheDocument()
    expect(screen.getByText(/Hecha el/)).toBeInTheDocument()
  })
})
