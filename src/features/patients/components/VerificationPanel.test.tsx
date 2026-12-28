import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeSession } from '../../../test/session'
import type { Patient } from '../api'
import { VerificationPanel } from './VerificationPanel'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const owner = { client_id: 'c1', full_name: 'José Pérez', is_primary: true, relationship: 'owner' }
const patient = { id: 'p1', name: 'Max', owners: [owner] } as unknown as Patient

const verification = (over: Record<string, unknown> = {}) => ({
  id: 'v1', person: { id: 'c1', name: 'José Pérez' }, scope: 'receive_info', scope_label: 'Recibir información', channel: 'phone', method: 'document_and_pet',
  outcome: 'verified', authorized: true, reason: null, caller_phone: null, phone_matches: null, note: null, verified_by: { id: 'u1', name: 'Recepción' }, created_at: '2027-01-18T15:00:00Z', ...over,
})

function mountPanel(permissions: string[], posted: { body: unknown }, reply: Record<string, unknown> = verification()) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('/auth/me')) return json({ data: makeSession({ permissions }) })
    if (init?.method === 'POST') {
      posted.body = JSON.parse(String(init.body))
      return json({ data: reply }, 201)
    }
    return json({ data: [verification({ id: 'v0', authorized: false, outcome: 'denied', reason: 'No figura como responsable de este paciente.', person: null })] })
  }))
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <VerificationPanel patient={patient} />
    </QueryClientProvider>,
  )
}

describe('VerificationPanel', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('lista las verificaciones recientes con quién y cuándo', async () => {
    mountPanel(['patients.patient.view'], { body: null })

    expect(await screen.findByText('Persona que no figura')).toBeInTheDocument()
    expect(screen.getByText('No autorizada')).toBeInTheDocument()
    expect(screen.getByText(/Registró Recepción/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Verificar identidad/ })).not.toBeInTheDocument()
  })

  it('registra la verificación y muestra que sí puede', async () => {
    const posted = { body: null as unknown }
    mountPanel(['patients.patient.view', 'patients.verification.record'], posted)

    await userEvent.click(await screen.findByRole('button', { name: '+ Verificar identidad' }))
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar y registrar' }))

    expect(await screen.findByText(/José Pérez sí puede: recibir información/)).toBeInTheDocument()
    expect(posted.body).toMatchObject({ client_id: 'c1', scope: 'receive_info', channel: 'phone', method: 'document_and_pet' })
  })

  it('avisa cuando el número no coincide con el registrado', async () => {
    mountPanel(['patients.patient.view', 'patients.verification.record'], { body: null }, verification({ phone_matches: false }))

    await userEvent.click(await screen.findByRole('button', { name: '+ Verificar identidad' }))
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar y registrar' }))

    await waitFor(() => expect(screen.getByText(/no es el que está registrado/)).toBeInTheDocument())
  })

  it('dice claramente cuando no se debe dar lo solicitado', async () => {
    mountPanel(['patients.patient.view', 'patients.verification.record'], { body: null }, verification({ authorized: false, outcome: 'denied', reason: 'No tiene autorización para: Recibir información.' }))

    await userEvent.click(await screen.findByRole('button', { name: '+ Verificar identidad' }))
    await userEvent.click(screen.getByRole('button', { name: 'Comprobar y registrar' }))

    expect(await screen.findByText(/No dar lo solicitado/)).toBeInTheDocument()
  })
})
