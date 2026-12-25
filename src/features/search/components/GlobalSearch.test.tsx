import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { GlobalSearch } from './GlobalSearch'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

function Where() {
  const location = useLocation()
  return <p data-testid="ruta">{location.pathname + location.search}</p>
}

function setup(permissions: string[]) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (url.includes('/patients?')) return json({ data: [{ id: 'P1', code: 'PAC-000001', name: 'Luna', primary_owner: { id: 'C1', full_name: 'José Pérez' } }] })
    if (url.includes('/clients?')) return json({ data: [{ id: 'C1', full_name: 'José Pérez', document_type: 'dni', document_number: '45678912', primary_phone: '+51987654321' }] })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/inicio']}>
        <Routes>
          <Route path="*" element={<><GlobalSearch /><Where /></>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('GlobalSearch', () => {
  it('encuentra pacientes y clientes y lleva a la ficha elegida', async () => {
    const fetchMock = setup(['clients.client.view', 'patients.patient.view'])
    const user = userEvent.setup()

    await user.type(await screen.findByRole('combobox', { name: 'Buscar paciente o cliente' }), 'jose')

    const patient = await screen.findByRole('option', { name: /Luna/ })
    expect(patient).toHaveTextContent('PAC-000001 · José Pérez')
    expect(await screen.findByRole('option', { name: /DNI 45678912/ })).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/clients?') && String(url).includes('q=jose'))).toBe(true)

    await user.click(patient)

    expect(screen.getByTestId('ruta')).toHaveTextContent('/pacientes?ficha=P1')
  })

  it('con el teclado: flecha abajo y Enter abren el resultado', async () => {
    setup(['clients.client.view', 'patients.patient.view'])
    const user = userEvent.setup()

    await user.type(await screen.findByRole('combobox'), 'jose')
    await screen.findByRole('option', { name: /DNI 45678912/ })
    await user.keyboard('{ArrowDown}{Enter}')

    expect(screen.getByTestId('ruta')).toHaveTextContent('/clientes?ficha=C1')
  })

  it('con menos de 2 letras no consulta y sin coincidencias lo dice', async () => {
    const fetchMock = setup(['clients.client.view'])
    const user = userEvent.setup()
    const box = await screen.findByRole('combobox')

    await user.type(box, 'j')
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/clients?'))).toBe(false)

    fetchMock.mockImplementation(async (url: string) => (url.includes('/clients?') ? json({ data: [] }) : json({}, 404)))
    await user.type(box, 'zz')
    expect(await screen.findByText('No encontramos coincidencias.')).toBeInTheDocument()
  })

  it('solo busca en lo que la persona puede ver y se oculta sin permisos', async () => {
    const fetchMock = setup(['clients.client.view'])
    const user = userEvent.setup()

    await user.type(await screen.findByRole('combobox'), 'jose')
    await screen.findByRole('option', { name: /DNI 45678912/ })

    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/patients?'))).toBe(false)
  })

  it('no aparece si la persona no ve clientes ni pacientes', async () => {
    setup(['tasks.inbox.view'])
    await waitFor(() => expect(screen.getByTestId('ruta')).toBeInTheDocument())
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })
})
