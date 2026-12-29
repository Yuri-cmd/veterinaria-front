import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MedicationsPanel } from './MedicationsPanel'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const MEDICATIONS = [
  { id: 'M1', name: 'Amoxicilina', active_ingredient: 'Amoxicilina', form: 'tablet', concentration: '250 mg', presentation: null, is_controlled: false, is_active: true, dose_limits: [] },
]

function setup() {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if ((init?.method ?? 'GET') !== 'GET') return json({ data: MEDICATIONS[0] })
    if (url.includes('/catalogs/species')) return json({ data: [{ code: 'canine', name: 'Perro' }] })
    if (url.includes('/pharmacy/medications')) return json({ data: MEDICATIONS })
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MedicationsPanel />
    </QueryClientProvider>,
  )
  return fetchMock
}

const sent = (mock: ReturnType<typeof setup>, method: string) => mock.mock.calls.find(([, init]) => init?.method === method)

afterEach(() => vi.unstubAllGlobals())

describe('MedicationsPanel', () => {
  it('crea un medicamento', async () => {
    const mock = setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: '+ Nuevo medicamento' }))
    await user.type(screen.getByLabelText('Nombre'), 'Meloxicam')
    await user.type(screen.getByLabelText('Principio activo'), 'Meloxicam')
    await user.click(screen.getByRole('combobox', { name: 'Forma' }))
    await user.click(screen.getByRole('option', { name: 'Suspensión oral' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(JSON.parse(String(sent(mock, 'POST')?.[1]?.body))).toMatchObject({ name: 'Meloxicam', form: 'oral_suspension', concentration: null, is_controlled: false })
  })

  it('define la dosis máxima de una especie', async () => {
    const mock = setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Dosis máxima de Amoxicilina' }))
    await user.click(screen.getByRole('button', { name: '+ Agregar especie' }))
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled()
    await user.click(screen.getByRole('combobox', { name: 'Especie' }))
    await user.click(screen.getByRole('option', { name: 'Perro' }))
    await user.type(screen.getByLabelText('Máximo por toma'), '12,5')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))

    const call = sent(mock, 'PUT')
    expect(call?.[0]).toContain('/pharmacy/medications/M1/dose-limits')
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ limits: [{ species: 'canine', unit: 'mg_kg', max_per_dose: 12.5, max_per_day: null }] })
  })
})
