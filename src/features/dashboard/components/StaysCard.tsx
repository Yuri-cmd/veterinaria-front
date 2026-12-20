import { cn } from '../../../shared/lib/cn'
import { DEMO_STAYS } from '../model/demoData'

/** Pacientes hospitalizados y su box. Hoy usa datos de demostración. */
export function StaysCard() {
  return (
    <article className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-sm">
        <h2 className="font-title text-title-lg text-on-surface">Hospitalización</h2>
        <span className="font-label text-label-md text-on-surface-variant">Box activos</span>
      </header>
      <ul className="flex flex-col gap-gutter-sm">
        {DEMO_STAYS.map((stay) => (
          <li key={stay.box} className="flex items-center justify-between gap-gutter-sm rounded-base bg-surface-container-low p-gutter-md">
            <div className="flex flex-col">
              <span className="font-title text-title-md text-on-surface">{stay.patient}</span>
              <span className="font-label text-label-md text-on-surface-variant">{stay.note}</span>
            </div>
            <span
              className={cn(
                'shrink-0 rounded-base border border-outline-variant bg-surface-container-lowest px-gutter-sm py-gutter-xs font-mono text-mono-md',
                stay.critical ? 'text-primary' : 'text-on-surface',
              )}
            >
              {stay.box}
            </span>
          </li>
        ))}
      </ul>
    </article>
  )
}
