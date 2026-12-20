import { describe, expect, it } from 'vitest'
import { dayLabel, shiftOf } from './dayLabel'

describe('etiqueta del día', () => {
  it('formatea la fecha y el turno en la zona horaria de la organización', () => {
    // 20 dic 2026, 14:00 UTC = 09:00 en Lima (UTC-5).
    expect(dayLabel(new Date('2026-12-20T14:00:00Z'), 'America/Lima')).toBe('Domingo 20 Dic · Turno matutino')
  })

  it('no usa la zona horaria del navegador: a las 03:00 UTC aún es el día anterior en Lima', () => {
    expect(dayLabel(new Date('2026-12-21T03:00:00Z'), 'America/Lima')).toBe('Domingo 20 Dic · Turno nocturno')
  })

  it.each([
    ['2026-12-20T14:00:00Z', 'matutino'], // 09:00 en Lima
    ['2026-12-20T17:59:00Z', 'matutino'], // 12:59
    ['2026-12-20T18:00:00Z', 'vespertino'], // 13:00
    ['2026-12-20T23:59:00Z', 'vespertino'], // 18:59
    ['2026-12-21T00:00:00Z', 'nocturno'], // 19:00
  ])('turno de %s', (instant, expected) => {
    expect(shiftOf(new Date(instant), 'America/Lima')).toBe(expected)
  })
})