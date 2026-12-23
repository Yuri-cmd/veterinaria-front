/** Hora local de la clínica (HH:MM) de un instante ISO. Lima si la clínica no indica otra zona. */
export function clockTime(iso: string, timezone = 'America/Lima'): string {
  return new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: timezone }).format(new Date(iso))
}

/** Fecha y hora cortas, p. ej. «23 dic, 15:30». */
export function dayAndTime(iso: string, timezone = 'America/Lima'): string {
  return new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: timezone }).format(
    new Date(iso),
  )
}

/** Minutos que faltan para un instante (nunca negativo). */
export function minutesLeft(iso: string, now: number): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 60_000))
}
