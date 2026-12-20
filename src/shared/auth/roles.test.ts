import { describe, expect, it } from 'vitest'
import { roleName } from './roles'

describe('roleName', () => {
  it('traduce los roles conocidos y deja los desconocidos', () => {
    expect(roleName('lab_technician')).toBe('Laboratorio')
    expect(roleName('rol_nuevo')).toBe('rol_nuevo')
  })
})
