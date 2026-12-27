import { Alert, Button } from '../../../shared/ui'
import type { SeriesResult } from '../api'
import { formatLong } from '../dates'

interface SeriesSummaryProps {
  result: SeriesResult
  onContinue: () => void
}

/** Resultado de agendar una serie: cuántas citas se crearon y qué fechas no se pudieron, con su razón. */
export function SeriesSummary({ result, onContinue }: SeriesSummaryProps) {
  return (
    <div className="flex w-full max-w-2xl flex-col gap-gutter-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl">
      <header className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-md text-on-surface">
          Se agendaron {result.created} de {result.requested} citas
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">Estas fechas no se pudieron agendar. Ofrécele otro día al tutor.</p>
      </header>
      <Alert tone="info">
        <ul className="flex flex-col gap-gutter-xs">
          {result.skipped.map((item) => (
            <li key={item.date}>
              <strong>{formatLong(item.date)}:</strong> {item.message}
            </li>
          ))}
        </ul>
      </Alert>
      <footer className="flex justify-end">
        <Button onClick={onContinue}>Ver la primera cita</Button>
      </footer>
    </div>
  )
}
