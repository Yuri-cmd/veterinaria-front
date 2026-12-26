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

export function todayIso(): string {
  return toIso(new Date())
}

const long = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })
const short = new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric' })
const range = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' })

export function formatLong(iso: string): string {
  const text = long.format(fromIso(iso))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function formatShort(iso: string): string {
  return short.format(fromIso(iso))
}

export function formatRange(from: string, to: string): string {
  return `${range.format(fromIso(from))} – ${range.format(fromIso(to))}`
}
