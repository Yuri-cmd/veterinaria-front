import { describe, expect, it } from 'vitest'
import type { Admission } from './api'
import { buildTicketHtml } from './ticket'

const ADMISSION = {
  id: 'AD1', code: 'ADM-2027-000007', status: 'waiting', status_label: 'En espera', allowed_next: [], priority: 'urgent', priority_label: 'Urgente',
  patient: { id: 'P1', name: 'Max <b>', code: 'PAC-000001', alert_level: 'critical' }, client: { id: 'C1', name: 'José Pérez' },
  appointment: { id: 'A1', code: 'CIT-2027-000001' }, staff: null, visit_reason: 'Vómitos desde ayer', destination: null, destination_label: null, destination_note: null,
  status_reason: null, triaged: true, flags: ['dolor'], arrived_at: '2027-01-20T14:00:00+00:00', arrived_time: '09:00', waiting_minutes: 3, lock_version: 0,
} as Admission

describe('buildTicketHtml', () => {
  const html = buildTicketHtml(ADMISSION, { organization: 'Veterinaria Demo', ruc: '20123456786', branch: 'Sede Central' })

  it('lleva el código de la cola, el paciente, el tutor y la hora de llegada', () => {
    expect(html).toContain('ADM-2027-000007')
    expect(html).toContain('José Pérez')
    expect(html).toContain('09:00')
    expect(html).toContain('Sede Central')
    expect(html).toContain('size: 80mm auto')
  })

  it('escapa el texto para que un nombre no inyecte HTML', () => {
    expect(html).toContain('Max &lt;b&gt;')
    expect(html).not.toContain('Max <b>')
  })

  it('no incluye la prioridad de triaje ni las banderas clínicas', () => {
    expect(html).not.toContain('Urgente')
    expect(html).not.toContain('dolor')
  })
})
