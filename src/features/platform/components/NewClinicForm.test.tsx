import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NewClinicForm } from './NewClinicForm'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const CATALOG = {
  plans: [
    { key: 'essential', label: 'Esencial', features: ['pharmacy'], limits: { max_branches: 1, max_users: 5, storage_quota_mb: 5120 } },
    { key: 'professional', label: 'Profesional', features: ['pharmacy', 'laboratory'], limits: { max_branches: 3, max_users: 25, storage_quota_mb: null } },
    { key: 'complete', label: 'Integral', features: ['pharmacy', 'laboratory', 'billing'], limits: { max_branches: null, max_users: null, storage_quota_mb: null } },
  ],
  features: [],
}

function setup(post: () => Response) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith('/platform/plans')) return json({ data: CATALOG })
    if (init?.method === 'POST') return post()
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  const onCreated = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <NewClinicForm onCancel={() => undefined} onCreated={onCreated} />
    </QueryClientProvider>,
  )
  return { fetchMock, onCreated }
}

async function fillClinic(user: ReturnType<typeof userEvent.setup>, ruc = '20100070970') {
  await user.type(screen.getByLabelText('Razón social'), 'Veterinaria Nueva S.A.C.')
  await user.type(screen.getByLabelText('RUC'), ruc)
  await user.click(screen.getByRole('button', { name: 'Siguiente' }))
}

async function fillAdmin(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Nombre del administrador'), 'Ana Torres')
  await user.type(screen.getByLabelText('Correo del administrador'), 'ana@nueva.test')
  await user.click(screen.getByRole('button', { name: 'Siguiente' }))
}

afterEach(() => vi.unstubAllGlobals())

describe('NewClinicForm', () => {
  it('no avanza sin razón social y un RUC de 11 dígitos', async () => {
    setup(() => json({}, 201))
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('Razón social'), 'Veterinaria Nueva S.A.C.')
    await user.type(screen.getByLabelText('RUC'), '2010007')
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled()
    await user.type(screen.getByLabelText('RUC'), '0970')
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeEnabled()
  })

  it('solo acepta dígitos en el RUC', async () => {
    setup(() => json({}, 201))
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('RUC'), '20a1-0')
    expect(screen.getByLabelText('RUC')).toHaveValue('2010')
  })

  it('crea la clínica en tres pasos, con el plan Profesional elegido por defecto', async () => {
    const created = { id: 'ORG9', name: 'Veterinaria Nueva S.A.C.', ruc: '20100070970', admin_email: 'ana@nueva.test' }
    const { fetchMock, onCreated } = setup(() => json({ data: created }, 201))
    const user = userEvent.setup()

    await fillClinic(user)
    await fillAdmin(user)
    expect(await screen.findByRole('radio', { name: /Profesional/ })).toBeChecked()
    await user.click(screen.getByRole('radio', { name: /Integral/ }))
    await user.click(screen.getByRole('button', { name: 'Crear clínica' }))

    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(post[0]).toContain('/platform/organizations')
    expect(JSON.parse(String(post[1]?.body))).toEqual({
      legal_name: 'Veterinaria Nueva S.A.C.',
      trade_name: null,
      ruc: '20100070970',
      branch_name: 'Sede principal',
      admin_name: 'Ana Torres',
      admin_email: 'ana@nueva.test',
      plan: 'complete',
    })
    await vi.waitFor(() => expect(onCreated).toHaveBeenCalledWith(created))
  })

  it('si el RUC ya existe vuelve al primer paso y lo dice bajo el campo', async () => {
    setup(() => json({ message: 'x', errors: { ruc: ['Ya hay una clínica registrada con ese RUC.'] } }, 422))
    const user = userEvent.setup()

    await fillClinic(user)
    await fillAdmin(user)
    await user.click(await screen.findByRole('button', { name: 'Crear clínica' }))

    expect(await screen.findByText('Ya hay una clínica registrada con ese RUC.')).toBeInTheDocument()
    expect(screen.getByLabelText('RUC')).toBeInTheDocument()
  })
})
