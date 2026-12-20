const DEFAULT_TIME_ZONE = 'America/Lima'

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Turno según la hora local de la organización: matutino hasta las 13:00, vespertino hasta las 19:00, luego nocturno. */
export function shiftOf(now: Date, timeZone: string = DEFAULT_TIME_ZONE): 'matutino' | 'vespertino' | 'nocturno' {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone }).format(now))

  if (hour < 13) {
    return 'matutino'
  }

  return hour < 19 ? 'vespertino' : 'nocturno'
}

/** "Domingo 20 Dic · Turno matutino", en la zona horaria de la organización (nunca la del navegador). */
export function dayLabel(now: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'short', timeZone }).formatToParts(now)
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? ''
  const month = part('month').replace('.', '')

  return `${capitalize(part('weekday'))} ${part('day')} ${capitalize(month)} · Turno ${shiftOf(now, timeZone)}`
}
