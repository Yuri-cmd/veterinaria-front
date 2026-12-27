/** Fechas de la agenda como texto `YYYY-MM-DD` (hora local de la clínica), sin pasar por zonas horarias. */

export function toIso(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function fromIso(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1)
}

export function addDays(iso: string, days: number): string {
  const date = fromIso(iso)
  date.setDate(date.getDate() + days)
  return toIso(date)
}

/** Lunes de la semana de la fecha. */
export function weekStart(iso: string): string {
  const day = fromIso(iso).getDay()
  return addDays(iso, day === 0 ? -6 : 1 - day)
}

/** Primer día del mes de la fecha. */
export function monthStart(iso: string): string {
  return `${iso.slice(0, 7)}-01`
}

/** Suma meses y deja la fecha en el día 1, para que ir al mes siguiente nunca se salte uno (31 de enero + 1 mes). */
export function addMonths(iso: string, months: number): string {
  const date = fromIso(monthStart(iso))
  date.setMonth(date.getMonth() + months)
  return toIso(date)
}

export type Frequency = 'weekly' | 'biweekly' | 'monthly'

/** Suma meses conservando el día; si el mes no lo tiene, queda en su último día (31 de enero + 1 mes = 28 de febrero). */
function addMonthsKeepingDay(iso: string, months: number): string {
  const date = fromIso(iso)
  const day = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + months)
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(day, last))
  return toIso(date)
}

/** Las fechas de una serie de controles periódicos, la primera incluida. Igual que el servidor. */
export function occurrences(iso: string, frequency: Frequency, count: number): string[] {
  return Array.from({ length: count }, (_, index) =>
    frequency === 'weekly' ? addDays(iso, 7 * index) : frequency === 'biweekly' ? addDays(iso, 14 * index) : addMonthsKeepingDay(iso, index),
  )
}

/** Las 6 semanas (42 días, de lunes a domingo) que cubren el mes de la fecha, con los días de relleno de los meses vecinos. */
export function monthGrid(iso: string): string[] {
  const first = weekStart(monthStart(iso))
  return Array.from({ length: 42 }, (_, index) => addDays(first, index))
}

export function todayIso(): string {
  return toIso(new Date())
}

const long = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })
const short = new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric' })
const range = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' })

const monthName = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric' })

export function formatMonth(iso: string): string {
  const text = monthName.format(fromIso(iso))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function formatLong(iso: string): string {
  const text = long.format(fromIso(iso))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function formatShort(iso: string): string {
  return short.format(fromIso(iso))
}

export function formatDayMonth(iso: string): string {
  return range.format(fromIso(iso)).replace('.', '')
}

export function formatRange(from: string, to: string): string {
  return `${range.format(fromIso(from))} – ${range.format(fromIso(to))}`
}
