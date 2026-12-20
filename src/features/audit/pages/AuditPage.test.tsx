import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { AUDITOR_PERMISSIONS, makeSession } from '../../../test/session'
import type { AuditLogEntry, CursorPage, SecurityEventEntry } from '../api'
import { AuditPage } from './AuditPage'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const log = (patch: Partial<AuditLogEntry> = {}): AuditLogEntry => ({
  id: 'l1',
  seq: 2,
  user_id: 'u1',
  user_name: 'Elena Ríos',
  action: 'updated',
  auditable_type: 'App\\Models\\User',
  auditable_id: 'u2',
  old_values: { name: 'Rosa' },
  new_values: { name: 'Rosa Quispe' },
  reason: null,
  ip: '127.0.0.1',
  occurred_at: '2026-12-20T14:30:15.000000Z',
  ...patch,
})

const event = (patch: Partial<SecurityEventEntry> = {}): SecurityEventEntry => ({
  id: 'e1',
  user_id: null,
  user_name: null,
  type: 'login_locked',
  severity: 'warning',
  ip: '10.0.0.9',
  metadata: { seconds_remaining: 120 },
  occurred_at: '2026-12-20T14:31:00.000000Z',
  ...patch,
})

const page = <T,>(data: T[], next: string | null = null): CursorPage<T> => ({
  data,
  meta: { per_page: 25, has_more: next !== null, next_cursor: next },
})

function setup(handlers: { logs?: () => Response; security?: () => Response } = {}) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions: AUDITOR_PERMISSIONS }) })
    if (url.includes('/audit/actors')) return json({ data: [{ id: 'u1', name: 'Elena Ríos' }, { id: 'u2', name: 'Rosa Quispe' }] })
    if (url.includes('/audit/logs')) return handlers.logs?.() ?? json(page([log()]))
    if (url.includes('/audit/security-events')) return handlers.security?.() ?? json(page([event()]))
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)

  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuditPage />
    </QueryClientProvider>,
  )

  return fetchMock
}

/** La lista (no las opciones del filtro, que repiten las mismas etiquetas). */
const list = async () => within(await screen.findByRole('table'))

/** Elige una opción del desplegable propio (no es un <select> nativo). */
async function choose(label: string, option: string) {
  await userEvent.click(screen.getByRole('combobox', { name: label }))
  await userEvent.click(screen.getByRole('option', { name: option }))
}

const auditCalls = (fetchMock: ReturnType<typeof setup>) =>
  fetchMock.mock.calls.map((call) => String(call[0])).filter((url) => url.includes('/audit/'))

describe('pantalla de auditoría', () => {
  beforeEach(() => {
    localStorage.clear()
    clearActiveBranch()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('lista los cambios en español, con el usuario y la hora de la organización', async () => {
    setup()

    const row = (await (await list()).findByText('Modificó')).closest('tr')!
    expect(within(row).getByText('Elena Ríos')).toBeInTheDocument()
    expect(within(row).getByText('Usuario')).toBeInTheDocument()
    expect(within(row).getByText('Rosa')).toBeInTheDocument()
    expect(within(row).getByText(/Rosa Quispe/)).toBeInTheDocument()
    // 14:30 UTC = 09:30 en Lima.
    expect(within(row).getByText(/09:30:15/)).toBeInTheDocument()
  })

  it('muestra "Sistema" cuando el cambio no lo hizo un usuario', async () => {
    setup({ logs: () => json(page([log({ user_id: null, user_name: null })])) })

    expect(await screen.findByText('Sistema')).toBeInTheDocument()
  })

  it('la pestaña de seguridad muestra severidad y detalle sin datos personales', async () => {
    setup()
    await userEvent.click(await screen.findByRole('tab', { name: 'Seguridad' }))

    const row = (await (await list()).findByText('Cuenta bloqueada por intentos fallidos')).closest('tr')!
    expect(within(row).getByText('Advertencia')).toBeInTheDocument()
    expect(within(row).getByText('Bloqueada durante 2 min')).toBeInTheDocument()
    expect(within(row).getByText('10.0.0.9')).toBeInTheDocument()
  })

  it('filtra por acción y manda el filtro al servidor', async () => {
    const fetchMock = setup()
    await list()

    await choose('Acción', 'Asignó rol')

    await vi.waitFor(() => expect(auditCalls(fetchMock).some((url) => url.includes('/audit/logs') && url.includes('action=role.attached'))).toBe(true))
  })

  it('filtra por usuario eligiéndolo por nombre', async () => {
    const fetchMock = setup()
    await list()

    await choose('Usuario', 'Rosa Quispe')

    await vi.waitFor(() => expect(auditCalls(fetchMock).some((url) => url.includes('/audit/logs') && url.includes('user_id=u2'))).toBe(true))
  })

  it('muestra los roles y el estado en español', async () => {
    setup({
      logs: () =>
        json(
          page([
            log({ id: 'r1', action: 'role.attached', old_values: null, new_values: { roles: ['lab_technician'] } }),
            log({ id: 'r2', seq: 3, old_values: { status: 'active' }, new_values: { status: 'suspended' } }),
          ]),
        ),
    })

    const table = await list()
    expect(await table.findByText('Laboratorio')).toBeInTheDocument()
    expect(table.getByText('Activo')).toBeInTheDocument()
    expect(table.getByText(/Suspendido/)).toBeInTheDocument()
    expect(table.queryByText('lab_technician')).not.toBeInTheDocument()
  })

  it('al cambiar de pestaña no arrastra el filtro de la otra', async () => {
    const fetchMock = setup()
    await list()
    await choose('Acción', 'Creó')

    await userEvent.click(screen.getByRole('tab', { name: 'Seguridad' }))

    await (await list()).findByText('Cuenta bloqueada por intentos fallidos')
    const security = auditCalls(fetchMock).filter((url) => url.includes('/audit/security-events'))
    expect(security.every((url) => !url.includes('type=created') && !url.includes('action='))).toBe(true)
  })

  it('"Cargar más" pide la página siguiente con el cursor', async () => {
    const fetchMock = setup({ logs: () => json(page([log()], 'cursor-2')) })

    await userEvent.click(await screen.findByRole('button', { name: 'Cargar más' }))

    await vi.waitFor(() => expect(auditCalls(fetchMock).some((url) => url.includes('cursor=cursor-2'))).toBe(true))
  })

  it('avisa cuando no hay registros', async () => {
    setup({ logs: () => json(page([])) })

    expect(await screen.findByText('No hay registros con esos filtros.')).toBeInTheDocument()
  })

  it('muestra el error de la API', async () => {
    setup({ logs: () => json({ title: 'Prohibido', detail: 'No tienes permiso para ver la bitácora.' }, 403) })

    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permiso para ver la bitácora.')
  })
})
