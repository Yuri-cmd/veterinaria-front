import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { StaffPanel } from './StaffPanel'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const problem = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify({ title: 'Error', status, ...body }), { status, headers: { 'Content-Type': 'application/problem+json' } })

const MEMBER = {
  id: 'S1', lock_version: 2, full_name: 'Sofía Martínez', document_type: 'dni', document_number: '40123456', job_title: 'Veterinaria',
  hired_at: '2024-03-01', terminated_at: null, status: 'active', specialties: ['surgery'], professional_credential_valid: false,
  credentials: [{ id: 'C1', type: 'cmvp', number: 'CMVP-1234', status: 'pending', expires_at: '2027-12-31', expired: false, valid: false, verified_at: null }],
  user: { id: 'U1', name: 'Sofía Martínez', email: 'sofia@clinica.test', status: 'active' },
}
const LINKABLE = [{ id: 'U2', name: 'Rosa Quispe', email: 'rosa@clinica.test' }]
const item = (code: string, name: string) => ({ code, name, parent_code: null, is_active: true, is_system: true, sort_order: 1, lock_version: 0 })

interface Overrides {
  onPost?: (url: string) => Response
}

function setup(permissions: string[], overrides: Overrides = {}) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (method === 'POST') return overrides.onPost?.(url) ?? json({ data: MEMBER }, 201)
    if (url.includes('/catalogs/document_type')) return json({ data: [item('dni', 'DNI'), item('ce', 'Carné de extranjería')] })
    if (url.includes('/catalogs/specialty')) return json({ data: [item('surgery', 'Cirugía'), item('dermatology', 'Dermatología')] })
    if (url.endsWith('/staff/linkable-users')) return json({ data: LINKABLE })
    if (url.includes('/staff')) return json({ data: url.includes('offboarded') ? [] : [MEMBER] })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <StaffPanel />
    </QueryClientProvider>,
  )
  return fetchMock
}

const callsTo = (mock: ReturnType<typeof setup>, method: string) => mock.mock.calls.filter(([, init]) => init?.method === method)
const bodyOf = (call: [string, RequestInit?]) => JSON.parse(String(call[1]?.body))

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('StaffPanel', () => {
  it('quien solo consulta ve la ficha y la colegiatura, sin acciones', async () => {
    setup(['staff.staff.view'])
    const user = userEvent.setup()

    expect(screen.queryByRole('button', { name: 'Nuevo personal' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Ver detalle de Sofía Martínez' }))

    const detail = screen.getByRole('region', { name: 'Detalle de Sofía Martínez' })
    expect(within(detail).getByText('CMVP-1234')).toBeInTheDocument()
    expect(within(detail).getByText('Pendiente de verificar')).toBeInTheDocument()
    expect(within(detail).queryByRole('button', { name: 'Verificar' })).not.toBeInTheDocument()
    expect(within(detail).queryByRole('button', { name: 'Dar de baja' })).not.toBeInTheDocument()
  })

  it('da de alta a una persona con documento y especialidades', async () => {
    const mock = setup(['staff.staff.view', 'staff.staff.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nuevo personal' }))
    const form = screen.getByRole('form', { name: 'Nuevo personal' })
    await user.type(within(form).getByLabelText('Nombre completo'), 'Marco Vargas')
    await user.click(within(form).getByRole('combobox', { name: /tipo de documento/i }))
    await user.click(await screen.findByRole('option', { name: 'DNI' }))
    await user.type(within(form).getByLabelText('Número de documento'), '71234567')
    await user.click(within(form).getByRole('button', { name: 'Siguiente' }))
    await user.click(await within(form).findByLabelText('Dermatología'))
    await user.click(within(form).getByRole('button', { name: 'Registrar persona' }))

    expect(bodyOf(callsTo(mock, 'POST')[0] as [string, RequestInit])).toEqual({
      full_name: 'Marco Vargas', document_type: 'dni', document_number: '71234567', job_title: null, hired_at: null, specialties: ['dermatology'],
    })
  })

  it('muestra con qué cuenta entra cada persona, o que no tiene acceso', async () => {
    setup(['staff.staff.view'])
    const user = userEvent.setup()

    expect(await screen.findByText('sofia@clinica.test')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ver detalle de Sofía Martínez' }))
    expect(within(screen.getByRole('region', { name: 'Detalle de Sofía Martínez' })).getByText('Entra al sistema como sofia@clinica.test')).toBeInTheDocument()
  })

  it('al dar de alta se puede vincular una cuenta de acceso sin ficha', async () => {
    const mock = setup(['staff.staff.view', 'staff.staff.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nuevo personal' }))
    const form = screen.getByRole('form', { name: 'Nuevo personal' })
    await user.type(within(form).getByLabelText('Nombre completo'), 'Rosa Quispe')
    await user.click(within(form).getByRole('combobox', { name: /tipo de documento/i }))
    await user.click(await screen.findByRole('option', { name: 'DNI' }))
    await user.type(within(form).getByLabelText('Número de documento'), '71234568')
    await user.click(within(form).getByRole('button', { name: 'Siguiente' }))
    await user.click(await within(form).findByRole('combobox', { name: 'Acceso al sistema' }))
    await user.click(await screen.findByRole('option', { name: 'Rosa Quispe (rosa@clinica.test)' }))
    await user.click(within(form).getByRole('button', { name: 'Registrar persona' }))

    expect(bodyOf(callsTo(mock, 'POST')[0] as [string, RequestInit])).toMatchObject({ full_name: 'Rosa Quispe', user_id: 'U2' })
  })

  it('al editar se puede desvincular la cuenta', async () => {
    const mock = setup(['staff.staff.view', 'staff.staff.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Ver detalle de Sofía Martínez' }))
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    const form = screen.getByRole('form', { name: 'Editar a Sofía Martínez' })
    expect(within(form).getByRole('combobox', { name: 'Acceso al sistema' })).toHaveTextContent('Sofía Martínez (sofia@clinica.test)')
    await user.click(within(form).getByRole('combobox', { name: 'Acceso al sistema' }))
    await user.click(await screen.findByRole('option', { name: 'Sin acceso al sistema' }))
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    const put = callsTo(mock, 'PUT')[0] as [string, RequestInit]
    expect(bodyOf(put)).toMatchObject({ user_id: null, lock_version: 2 })
  })

  it('quien no administra el personal no consulta las cuentas vinculables', async () => {
    const mock = setup(['staff.staff.view'])

    await screen.findByText('Sofía Martínez')
    expect(mock.mock.calls.some(([url]) => String(url).endsWith('/staff/linkable-users'))).toBe(false)
  })

  it('verifica una colegiatura y exige motivo para rechazarla', async () => {
    const mock = setup(['staff.staff.view', 'staff.credential.verify'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Ver detalle de Sofía Martínez' }))
    await user.click(screen.getByRole('button', { name: 'Rechazar' }))
    expect(screen.getByRole('button', { name: 'Confirmar rechazo' })).toBeDisabled()
    await user.type(screen.getByLabelText('Motivo del rechazo'), 'Número ilegible')
    await user.click(screen.getByRole('button', { name: 'Confirmar rechazo' }))

    const [url, init] = callsTo(mock, 'POST')[0]!
    expect(url).toContain('/staff/S1/credentials/C1/verify')
    expect(JSON.parse(String(init?.body))).toEqual({ decision: 'rejected', note: 'Número ilegible' })
  })

  it('la baja exige un motivo de al menos 5 caracteres y envía la nota', async () => {
    const mock = setup(['staff.staff.view', 'staff.staff.manage'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Ver detalle de Sofía Martínez' }))
    await user.click(screen.getByRole('button', { name: 'Dar de baja' }))
    expect(screen.getByRole('button', { name: 'Confirmar baja' })).toBeDisabled()
    await user.type(screen.getByLabelText('Motivo de la baja'), 'Renuncia')
    await user.click(screen.getByRole('button', { name: 'Confirmar baja' }))

    const [url, init] = callsTo(mock, 'POST')[0]!
    expect(url).toContain('/staff/S1/offboard')
    expect(JSON.parse(String(init?.body))).toEqual({ note: 'Renuncia' })
  })

  it('muestra el aviso del servidor si no se puede dar de baja', async () => {
    setup(['staff.staff.view', 'staff.staff.manage'], {
      onPost: () => problem(403, { detail: 'No puedes darte de baja a ti mismo.' }),
    })
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Ver detalle de Sofía Martínez' }))
    await user.click(screen.getByRole('button', { name: 'Dar de baja' }))
    await user.type(screen.getByLabelText('Motivo de la baja'), 'Renuncia')
    await user.click(screen.getByRole('button', { name: 'Confirmar baja' }))

    expect(await screen.findByText('No puedes darte de baja a ti mismo.')).toBeInTheDocument()
  })

  it('el filtro de dados de baja consulta ese estado', async () => {
    const mock = setup(['staff.staff.view'])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Dados de baja' }))

    expect(await screen.findByText('No hay personal dado de baja.')).toBeInTheDocument()
    expect(mock.mock.calls.some(([url]) => String(url).includes('/staff?status=offboarded'))).toBe(true)
  })
})
