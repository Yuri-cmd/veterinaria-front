import { describe, expect, it } from 'vitest'
import type { CalendarBlock } from './api'
import { blocksByDay } from './blocks'

const block = (overrides: Partial<CalendarBlock> = {}): CalendarBlock => ({
  id: 'B1', resource: { id: 'R1', name: 'Consultorio 1' }, starts_on: '2027-03-03', starts_time: '09:00', ends_on: '2027-03-03', ends_time: '12:00', reason: 'Mantenimiento', ...overrides,
})

describe('blocksByDay', () => {
  it('un bloqueo de un solo día muestra su tramo', () => {
    const result = blocksByDay([block()], ['2027-03-02', '2027-03-03'])

    expect(result.has('2027-03-02')).toBe(false)
    expect(result.get('2027-03-03')).toEqual([{ id: 'B1', resource: 'Consultorio 1', reason: 'Mantenimiento', span: '09:00 – 12:00' }])
  })

  it('uno de varios días aparece en cada día con la parte que le toca', () => {
    const result = blocksByDay([block({ starts_on: '2027-03-03', ends_on: '2027-03-05', ends_time: '17:00' })], ['2027-03-03', '2027-03-04', '2027-03-05', '2027-03-06'])

    expect(result.get('2027-03-03')?.[0]?.span).toBe('Desde las 09:00')
    expect(result.get('2027-03-04')?.[0]?.span).toBe('Todo el día')
    expect(result.get('2027-03-05')?.[0]?.span).toBe('Hasta las 17:00')
    expect(result.has('2027-03-06')).toBe(false)
  })

  it('varios bloqueos el mismo día se conservan todos', () => {
    const result = blocksByDay([block(), block({ id: 'B2', resource: { id: 'R2', name: 'Quirófano' }, reason: 'Limpieza' })], ['2027-03-03'])
    expect(result.get('2027-03-03')?.map((item) => item.resource)).toEqual(['Consultorio 1', 'Quirófano'])
  })

  it('un recurso sin nombre no rompe el aviso', () => {
    expect(blocksByDay([block({ resource: { id: 'R9', name: null } })], ['2027-03-03']).get('2027-03-03')?.[0]?.resource).toBe('Recurso')
  })
})
