import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearActiveBranch } from '../../../shared/branch/activeBranch'
import type { SessionUser } from '../../../shared/auth'
import { AUDITOR_PERMISSIONS, RECEPTIONIST_PERMISSIONS, VET_PERMISSIONS, makeSession } from '../../../test/session'
import { DashboardPage } from './DashboardPage'

function renderDashboard(session: SessionUser) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: session }), { status: 200 })))

  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('panel clínico', () => {
  beforeEach(() => {
    localStorage.clear()
    clearActiveBranch()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('avisa que las cifras son de demostración', async () => {
    renderDashboard(makeSession({ permissions: RECEPTIONIST_PERMISSIONS }))

    expect(await screen.findByText('Datos de demostración')).toBeInTheDocument()
  })

  it('recepción ve citas y vacunación, pero no hospitalización ni laboratorio', async () => {
    renderDashboard(makeSession({ permissions: RECEPTIONIST_PERMISSIONS }))

    expect(await screen.findByText('Citas de hoy')).toBeInTheDocument()
    expect(screen.getByText('Vacunación')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Próximas consultas' })).toBeInTheDocument()
    expect(screen.queryByText('Hospitalizados')).not.toBeInTheDocument()
    expect(screen.queryByText('Laboratorio')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Hospitalización' })).not.toBeInTheDocument()
  })

  it('los accesos rápidos son solo los que el usuario puede ejecutar', async () => {
    renderDashboard(makeSession({ permissions: RECEPTIONIST_PERMISSIONS }))

    expect(await screen.findByText('Registrar nuevo paciente')).toBeInTheDocument()
    expect(screen.queryByText('Orden de laboratorio')).not.toBeInTheDocument()
    expect(screen.queryByText('Emitir receta médica')).not.toBeInTheDocument()
  })

  it('veterinaria ve hospitalización, laboratorio y todos los accesos', async () => {
    renderDashboard(makeSession({ roles: ['veterinarian'], permissions: VET_PERMISSIONS }))

    expect(await screen.findByText('Hospitalizados')).toBeInTheDocument()
    expect(screen.getByText('Laboratorio')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Hospitalización' })).toBeInTheDocument()
    expect(screen.getByText('Orden de laboratorio')).toBeInTheDocument()
    expect(screen.getByText('Emitir receta médica')).toBeInTheDocument()
  })

  it('un rol sin indicadores clínicos recibe un aviso en lugar de un panel vacío', async () => {
    renderDashboard(makeSession({ roles: ['auditor'], permissions: AUDITOR_PERMISSIONS.filter((p) => p !== 'patients.patient.view') }))

    expect(await screen.findByText(/no tiene indicadores clínicos/)).toBeInTheDocument()
    expect(screen.queryByText('Citas de hoy')).not.toBeInTheDocument()
  })

  it('el filtro de estado de las consultas oculta las que no coinciden', async () => {
    renderDashboard(makeSession({ permissions: RECEPTIONIST_PERMISSIONS }))
    await screen.findByText('Max · Golden Retriever')

    await userEvent.setup().click(screen.getByRole('button', { name: 'En espera' }))

    expect(screen.queryByText('Max · Golden Retriever')).not.toBeInTheDocument()
    expect(screen.getByText('Luna · Gato Europeo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'En espera' })).toHaveAttribute('aria-pressed', 'true')
  })
})