import { describe, expect, it } from 'vitest'
import { addMonths, formatMonth, monthGrid, monthStart, occurrences, weekStart } from './dates'

describe('fechas de la agenda', () => {
  it('suma meses sin saltarse ninguno aunque el día no exista en el siguiente', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-01')
    expect(addMonths('2027-03-31', -1)).toBe('2027-02-01')
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-01')
    expect(addMonths('2027-01-10', -1)).toBe('2026-12-01')
  })

  it('el mes se muestra en español con el año', () => {
    expect(formatMonth('2027-02-14')).toBe('Febrero de 2027')
    expect(monthStart('2027-02-14')).toBe('2027-02-01')
  })

  it('la grilla del mes son 6 semanas completas que empiezan en lunes', () => {
    const grid = monthGrid('2027-02-14')

    expect(grid).toHaveLength(42)
    expect(grid[0]).toBe('2027-02-01') // 1 de febrero de 2027 es lunes
    expect(grid[41]).toBe('2027-03-14')
    expect(weekStart(grid[0] as string)).toBe(grid[0])
  })

  it('cuando el mes no empieza en lunes arranca en el lunes anterior', () => {
    const grid = monthGrid('2027-01-20') // 1 de enero de 2027 es viernes

    expect(grid[0]).toBe('2026-12-28')
    expect(grid).toContain('2027-01-31')
  })

  it('occurrences: semanal, cada 2 semanas y mensual sin desbordar', () => {
    expect(occurrences('2027-01-20', 'weekly', 3)).toEqual(['2027-01-20', '2027-01-27', '2027-02-03'])
    expect(occurrences('2027-01-20', 'biweekly', 3)).toEqual(['2027-01-20', '2027-02-03', '2027-02-17'])
    // El 31 de enero sigue con el 28 de febrero, no con marzo, y vuelve al 31 en marzo.
    expect(occurrences('2027-01-31', 'monthly', 3)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31'])
  })
})
