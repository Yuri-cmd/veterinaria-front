import { useState } from 'react'
import { Link } from 'react-router'
import { cn } from '../../../shared/lib/cn'
import { DEMO_CONSULTATIONS, STATUS_LABELS, type ConsultationStatus } from '../model/demoData'

type Filter = 'all' | 'espera' | 'consulta'

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'espera', label: 'En espera' },
  { value: 'consulta', label: 'En consulta' },
]

const statusClasses: Record<ConsultationStatus, string> = {
  consulta: 'bg-primary/10 text-primary',
  espera: 'bg-secondary-container text-on-secondary-container',
  confirmada: 'bg-surface-container text-on-surface-variant',
}

/** Próximas consultas del día, con filtro por estado. Hoy usa datos de demostración. */
export function ConsultationsCard({ branchName }: { branchName: string }) {
  const [filter, setFilter] = useState<Filter>('all')
  const rows = DEMO_CONSULTATIONS.filter((row) => filter === 'all' || row.status === filter)

  return (
    <article className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg xl:col-span-8">
      <header className="flex flex-col justify-between gap-gutter-md sm:flex-row sm:items-center">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-lg text-on-surface">Próximas consultas</h2>
          <p className="font-label text-label-md text-on-surface-variant">{branchName} · Orden cronológico</p>
        </div>
        <div role="group" aria-label="Filtrar consultas por estado" className="flex flex-wrap items-center gap-gutter-xs">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
              className={cn(
                'rounded-full px-gutter-md py-gutter-xs font-label text-label-md transition-colors duration-state-change ease-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                filter === item.value
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {rows.length === 0 ? (
        <p className="py-gutter-lg text-center font-body text-body-md text-on-surface-variant">No hay consultas con ese estado.</p>
      ) : (
        <ul className="divide-y divide-outline-variant">
          {rows.map((row) => (
            <li key={row.time} className="flex flex-col justify-between gap-gutter-sm py-gutter-md sm:flex-row sm:items-center">
              <div className="flex items-center gap-gutter-md">
                <span className="shrink-0 rounded-base bg-surface-container-low px-gutter-sm py-gutter-xs font-mono text-mono-md text-on-surface tabular-nums">
                  {row.time}
                </span>
                <div className="flex flex-col">
                  <span className="font-title text-title-md text-on-surface">{row.patient}</span>
                  <span className="font-body text-body-md text-on-surface-variant">
                    Tutor: {row.owner} · {row.reason}
                  </span>
                </div>
              </div>
              <span className={cn('shrink-0 self-start rounded-full px-gutter-md py-gutter-xs font-label text-label-md sm:self-center', statusClasses[row.status])}>
                {STATUS_LABELS[row.status]}
              </span>
            </li>
          ))}
        </ul>
      )}

      <footer className="flex items-center justify-between border-t border-outline-variant pt-gutter-sm">
        <span className="font-label text-label-md text-on-surface-variant">Mostrando {rows.length} de 18 citas del día</span>
        <Link to="/agenda" className="font-label text-label-lg text-primary hover:underline">
          Ver agenda completa
        </Link>
      </footer>
    </article>
  )
}
