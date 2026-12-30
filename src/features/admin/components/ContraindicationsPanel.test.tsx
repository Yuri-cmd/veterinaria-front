import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ContraindicationsPanel } from './ContraindicationsPanel'

const json = (body: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status })
const rule = { id: 'C1', active_ingredient: 'Meloxicam', condition: 'insuficiencia renal', aliases: ['falla renal'], note: null }

function setup(rules: unknown[] = [rule]) {
  const calls: { url: string; method: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      if (method !== 'GET') {
        calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null })
        return method === 'DELETE' ? json(null, 204) : json({ data: rule }, 201)
      }
      if (url.includes('/pharmacy/contraindications')) return json({ data: rules })
      if (url.includes('/pharmacy/medications')) return json({ data: [{ id: 'M1', active_ingredient: 'Meloxicam' }, { id: 'M2', active_ingredient: 'Meloxicam' }] })
      return json({}, 404)
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ContraindicationsPanel />
    </QueryClientProvider>,
  )
  return { calls }
}

afterEach(() => vi.unstubAllGlobals())

describe('ContraindicationsPanel', () => {
  it('crea una regla con el principio activo del catálogo y sus otros nombres', async () => {
    const { calls } = setup([])
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: '+ Nueva contraindicación' }))
    const form = screen.getByRole('form', { name: 'Nueva contraindicación' })
    await user.click(within(form).getByRole('combobox', { name: 'Principio activo' }))
    await user.click(await screen.findByRole('option', { name: 'Meloxicam' }))
    await user.type(within(form).getByLabelText('Condición del paciente'), 'insuficiencia renal')
    await user.type(within(form).getByLabelText('Otros nombres (opcional)'), 'falla renal, ')
    await user.click(within(form).getByRole('button', { name: 'Guardar' }))

    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]?.body).toEqual({ active_ingredient: 'Meloxicam', condition: 'insuficiencia renal', aliases: ['falla renal'], note: null })
  })

  it('pide confirmar antes de quitar una regla', async () => {
    const { calls } = setup()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Quitar Meloxicam con insuficiencia renal' }))
    expect(calls).toHaveLength(0)
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Quitar' }))

    await waitFor(() => expect(calls[0]?.method).toBe('DELETE'))
    expect(calls[0]?.url).toContain('/pharmacy/contraindications/C1')
  })
})
