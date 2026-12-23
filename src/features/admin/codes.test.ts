import { describe, expect, it } from 'vitest'
import { catalogCode, facilityCode } from './codes'

describe('codes', () => {
  it('genera códigos de áreas y recursos en mayúsculas, sin tildes ni símbolos', () => {
    expect(facilityCode('Consultorio 1')).toBe('CONSULTORIO-1')
    expect(facilityCode('  Cirugía / Quirófano (A)  ')).toBe('CIRUGIA-QUIROFANO-A')
  })

  it('limita la longitud a 20 sin dejar un guion al final', () => {
    const code = facilityCode('Sala de procedimientos especiales')
    expect(code.length).toBeLessThanOrEqual(20)
    expect(code.endsWith('-')).toBe(false)
  })

  it('genera códigos de catálogo en minúsculas con guion bajo', () => {
    expect(catalogCode('Gato persa')).toBe('gato_persa')
    expect(catalogCode('Perú — Ñandú')).toBe('peru_nandu')
  })

  it('devuelve vacío si el nombre no tiene letras ni números', () => {
    expect(facilityCode('---')).toBe('')
    expect(catalogCode('¿?')).toBe('')
  })
})
