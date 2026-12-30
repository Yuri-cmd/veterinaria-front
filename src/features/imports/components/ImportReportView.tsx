import { Badge } from '../../../shared/ui/atoms'
import type { ImportReport } from '../api'

/** Solo se detallan las filas que no van a entrar: son las que hay que mirar. */
export function ImportReportView({ report }: { report: ImportReport }) {
  const problems = report.rows.filter((row) => row.status !== 'ready')

  return (
    <div className="flex flex-col gap-gutter-md">
      <p role="status" className="flex flex-wrap gap-gutter-sm">
        <Badge tone="success">{report.ready} {report.ready === 1 ? 'se importará' : 'se importarán'}</Badge>
        <Badge tone="neutral">{report.skipped} ya estaban</Badge>
        <Badge tone={report.errors > 0 ? 'danger' : 'neutral'}>{report.errors} con error</Badge>
      </p>
      {problems.length > 0 && (
        <ul aria-label="Filas que no se importarán" className="flex max-h-80 flex-col gap-gutter-xs overflow-y-auto">
          {problems.map((row) => (
            <li key={row.row} className="flex flex-wrap items-baseline gap-gutter-sm rounded-base border border-outline-variant p-gutter-sm font-body text-body-md">
              <Badge tone={row.status === 'error' ? 'danger' : 'neutral'}>Fila {row.row}</Badge>
              <span className="text-on-surface">{row.label}</span>
              <span className="text-on-surface-variant">{row.message}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
