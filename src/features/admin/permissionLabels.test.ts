import { describe, expect, it } from 'vitest'
import { applyLevel, levelOf, viewPermissions } from './permissionLabels'

const CLIENTS = ['clients.client.view', 'clients.client.create', 'clients.client.update']
const TRIAGE = ['admission.triage.perform']

describe('niveles de acceso por módulo', () => {
  it('reconoce los permisos de solo consulta', () => {
    expect(viewPermissions(CLIENTS)).toEqual(['clients.client.view'])
    expect(viewPermissions(TRIAGE)).toEqual([])
  })

  it('describe lo marcado como sin acceso, solo ver, completo o personalizado', () => {
    expect(levelOf(CLIENTS, [])).toBe('none')
    expect(levelOf(CLIENTS, ['clients.client.view'])).toBe('view')
    expect(levelOf(CLIENTS, CLIENTS)).toBe('all')
    expect(levelOf(CLIENTS, ['clients.client.create'])).toBeNull()
    expect(levelOf(CLIENTS, ['clients.client.view', 'clients.client.create'])).toBeNull()
  })

  it('un módulo sin permisos de consulta solo puede estar sin acceso o completo', () => {
    expect(levelOf(TRIAGE, [])).toBe('none')
    expect(levelOf(TRIAGE, TRIAGE)).toBe('all')
  })

  it('aplicar un nivel solo toca los permisos de ese módulo', () => {
    const chosen = ['patients.patient.view', ...CLIENTS]
    expect(applyLevel(CLIENTS, chosen, 'view').sort()).toEqual(['clients.client.view', 'patients.patient.view'])
    expect(applyLevel(CLIENTS, chosen, 'none')).toEqual(['patients.patient.view'])
    expect(applyLevel(CLIENTS, ['patients.patient.view'], 'all').sort()).toEqual(['clients.client.create', 'clients.client.update', 'clients.client.view', 'patients.patient.view'])
  })
})
