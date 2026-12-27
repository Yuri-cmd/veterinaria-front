import type { CalendarBlock } from './api'

export interface BlockOnDay {
  id: string
  resource: string
  reason: string
  /** «Todo el día», «Desde las 09:00», «Hasta las 12:00» o «09:00 – 12:00». */
  span: string
}

function spanOf(block: CalendarBlock, day: string): string {
  const starts = block.starts_on === day
  const ends = block.ends_on === day
  if (starts && ends) return `${block.starts_time} – ${block.ends_time}`
  if (starts) return `Desde las ${block.starts_time}`
  if (ends) return `Hasta las ${block.ends_time}`
  return 'Todo el día'
}

/** Reparte los bloqueos por día: uno que dura varios días aparece en cada uno, con la parte que le toca. */
export function blocksByDay(blocks: readonly CalendarBlock[], days: readonly string[]): Map<string, BlockOnDay[]> {
  const result = new Map<string, BlockOnDay[]>()
  for (const day of days) {
    const touching = blocks.filter((block) => block.starts_on <= day && block.ends_on >= day)
    if (touching.length > 0) {
      result.set(
        day,
        touching.map((block) => ({ id: block.id, resource: block.resource.name ?? 'Recurso', reason: block.reason, span: spanOf(block, day) })),
      )
    }
  }
  return result
}
