import type { SessionUser } from '../shared/auth'

/** Sesión de prueba completa (la forma real de `/auth/me`). Se sobrescribe lo que cada prueba necesite. */
export function makeSession(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: '01USER00000000000000000001',
    name: 'Rosa Quispe',
    email: 'rosa@clinica.test',
    is_platform_admin: false,
    organization: {
      id: '01ORG000000000000000000001',
      name: 'Veterinaria Demo',
      ruc: '20123456786',
      timezone: 'America/Lima',
      currency: 'PEN',
      locale: 'es-PE',
    },
    branches: [{ id: 'B-CENTRAL', name: 'Sede Central', code: 'CENTRAL' }],
    active_branch_id: 'B-CENTRAL',
    roles: ['receptionist'],
    permissions: [],
    features: [],
    features_read_only: [],
    support_access: null,
    mfa: { enabled: false, required: false, enrollment_required: false },
    security: { pin_enabled: false, idle_lock_minutes: 15, locked: false },
    ...overrides,
  }
}

export const TWO_BRANCHES = [
  { id: 'B-CENTRAL', name: 'Sede Central', code: 'CENTRAL' },
  { id: 'B-NORTE', name: 'Sede Norte', code: 'NORTE' },
]

export const RECEPTIONIST_PERMISSIONS = [
  'clients.client.view',
  'patients.patient.view',
  'patients.patient.create',
  'scheduling.appointment.view',
  'scheduling.appointment.manage',
]

export const VET_PERMISSIONS = [
  ...RECEPTIONIST_PERMISSIONS,
  'clinical.encounter.view',
  'hospitalization.stay.monitor',
  'lab.order.request',
  'pharmacy.prescription.issue',
]

export const AUDITOR_PERMISSIONS = ['audit.log.view', 'admin.organization.view', 'patients.patient.view']
