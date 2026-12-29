import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConsultationHelpers } from './ConsultationHelpers'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const TEMPLATE = { id: 'T1', name: 'Gastritis leve', fields: { plan: 'Dieta blanda' }, can_remove: false }

function setup(current: Record<string, string> = {}, busy = false) {
  const onApply = vi.fn()
  const onCopyPrevious = vi.fn()
  const saved: unknown[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        saved.push(JSON.parse(String(init.body)))
        return json({ data: TEMPLATE }, 201)
      }
      return json({ data: [TEMPLATE] })
    }),
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ConsultationHelpers current={current} onApply={onApply} onCopyPrevious={onCopyPrevious} copying={false} busy={busy} />
    </QueryClientProvider>,
  )

  return { onApply, onCopyPrevious, saved }
}

afterEach(() => vi.unstubAllGlobals())

describe('ConsultationHelpers', () => {
  it('aplica la plantilla elegida y no ofrece quitar una ajena', async () => {
    const user = userEvent.setup()
    const { onApply } = setup()

    expect(screen.getByRole('button', { name: 'Aplicar plantilla' })).toBeDisabled()
    await user.click(screen.getByRole('combobox', { name: 'Plantilla de consulta' }))
    await user.click(await screen.findByRole('option', { name: 'Gastritis leve' }))
    await user.click(screen.getByRole('button', { name: 'Aplicar plantilla' }))

    expect(onApply).toHaveBeenCalledWith({ plan: 'Dieta blanda' })
    expect(screen.queryByRole('button', { name: 'Quitar plantilla' })).not.toBeInTheDocument()
  })

  it('guarda lo escrito como plantilla', async () => {
    const user = userEvent.setup()
    const { saved } = setup({ plan: 'Reposo' })

    await user.click(screen.getByRole('button', { name: 'Guardar como plantilla' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Nombre de la plantilla'), 'Reposo')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar plantilla' }))

    await vi.waitFor(() => expect(saved).toEqual([{ name: 'Reposo', fields: { plan: 'Reposo' } }]))
  })

  it('no deja copiar mientras hay cambios sin guardar', () => {
    setup({}, true)

    expect(screen.getByRole('button', { name: 'Copiar de la última consulta' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Guardar como plantilla' })).toBeDisabled()
  })
})
