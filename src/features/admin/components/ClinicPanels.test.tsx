import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import { makeSession } from '../../../test/session'
import { ClinicDataPanel, ClinicPlanPanel, ClinicSecurityPanel } from './ClinicPanels'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

const PLAN = {
  plan: 'essential',
  plan_label: 'Esencial',
  limits: {
    branches: { used: 1, limit: 1 },
    users: { used: 2, limit: 5 },
    storage_mb: { used: null, limit: 5120 },
  },
  modules: [
    { key: 'laboratory', label: 'Laboratorio', status: 'none' },
    { key: 'pharmacy', label: 'Farmacia', status: 'active' },
    { key: 'billing', label: 'Facturación', status: 'read_only' },
  ],
}

function setup(ui: React.ReactElement, permissions: string[], idleMinutes = 15) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('/auth/me')) {
      return json({ data: makeSession({ permissions, security: { pin_enabled: false, idle_lock_minutes: idleMinutes, locked: false } }) })
    }
    if (url.endsWith('/organization/plan')) return json({ data: PLAN })
    if (url.endsWith('/organization/security') && init?.method === 'PUT') return json({ data: {} })
    return json({ data: [] })
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearActiveBranch()
})

describe('ClinicDataPanel', () => {
  it('muestra los datos de la clínica sin permitir editarlos', async () => {
    setup(<ClinicDataPanel />, ['admin.organization.view'])

    expect(await screen.findByText('Veterinaria Demo')).toBeInTheDocument()
    expect(screen.getByText('20123456786')).toBeInTheDocument()
    expect(screen.getByText('Lima (Perú)')).toBeInTheDocument()
    expect(screen.getByText('Soles (S/)')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })
})

describe('ClinicSecurityPanel', () => {
  it('marca el tiempo actual y guarda el nuevo al elegirlo', async () => {
    const fetchMock = setup(<ClinicSecurityPanel />, ['admin.organization.view', 'admin.organization.manage'])
    const user = userEvent.setup()

    const group = await screen.findByRole('radiogroup', { name: 'Bloquear la pantalla después de' })
    expect(await screen.findByRole('radio', { name: '15 min' })).toBeChecked()

    await user.click(screen.getByRole('radio', { name: '30 min' }))

    expect(await screen.findByText(/Se aplica en todos los equipos/)).toBeInTheDocument()
    const put = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/organization/security') && init?.method === 'PUT')
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({ idle_lock_minutes: 30 })
    expect(group).toBeInTheDocument()
  })

  it('quien solo consulta no puede cambiarlo', async () => {
    setup(<ClinicSecurityPanel />, ['admin.organization.view'])

    expect(await screen.findByRole('radio', { name: '15 min' })).toBeDisabled()
    expect(screen.getByText('Solo la administración puede cambiarlo.')).toBeInTheDocument()
  })
})

describe('ClinicPlanPanel', () => {
  it('muestra el plan, el uso frente al límite y el estado de cada módulo', async () => {
    setup(<ClinicPlanPanel />, ['admin.organization.view'])

    expect(await screen.findByRole('heading', { name: 'Plan Esencial' })).toBeInTheDocument()
    expect(screen.getByText('1 de 1')).toBeInTheDocument()
    expect(screen.getByText('2 de 5')).toBeInTheDocument()
    expect(screen.getByText(/Llegaste al límite de tu plan/)).toBeInTheDocument()

    const items = screen.getAllByRole('listitem')
    expect(items.find((item) => item.textContent?.includes('Laboratorio'))).toHaveTextContent('No contratado')
    expect(items.find((item) => item.textContent?.includes('Farmacia'))).toHaveTextContent('Incluido')
    expect(items.find((item) => item.textContent?.includes('Facturación'))).toHaveTextContent('Solo lectura')
  })
})
