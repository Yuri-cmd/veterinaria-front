import { describe, expect, it } from 'vitest'
import { initialsOf } from './initials'

describe('iniciales', () => {
  it.each([
    ['Dra. Sofía Martínez', 'SM'],
    ['Rosa Quispe', 'RQ'],
    ['Marco', 'M'],
    ['  elena   ríos  vargas ', 'ER'],
    ['Dr. Pérez', 'P'],
    ['', ''],
  ])('%s -> %s', (name, expected) => {
    expect(initialsOf(name)).toBe(expected)
  })
})