import { describe, expect, it } from 'vitest'
import { can, canAny } from './permissions'

describe('permisos de la sesión', () => {
  const user = { permissions: ['patients.patient.view', 'scheduling.appointment.view'] }

  it('can responde solo por el permiso exacto', () => {
    expect(can(user, 'patients.patient.view')).toBe(true)
    expect(can(user, 'patients.patient.create')).toBe(false)
  })

  it('sin sesión nadie tiene permisos', () => {
    expect(can(null, 'patients.patient.view')).toBe(false)
    expect(can(undefined, 'patients.patient.view')).toBe(false)
    expect(canAny(null, ['patients.patient.view'])).toBe(false)
  })

  it('canAny acepta uno de varios y una lista vacía significa sin requisito', () => {
    expect(canAny(user, ['lab.order.request', 'patients.patient.view'])).toBe(true)
    expect(canAny(user, ['lab.order.request', 'lab.order.process'])).toBe(false)
    expect(canAny(user, [])).toBe(true)
    expect(canAny(null, [])).toBe(true)
  })

  it('tolera una sesión sin la lista de permisos', () => {
    expect(can({} as { permissions: string[] }, 'patients.patient.view')).toBe(false)
  })
})
