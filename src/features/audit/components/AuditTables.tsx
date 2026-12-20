import { Badge } from '../../../shared/ui'
import type { AuditLogEntry, SecurityEventEntry } from '../api'
import { actionLabel, changesOf, entityLabel, eventDetail, eventLabel, fieldLabel, formatWhen, SEVERITY_LABELS, severityTone } from '../model/labels'

const th = 'px-gutter-md py-gutter-sm text-left font-label text-label-md text-on-surface-variant'
const td = 'px-gutter-md py-gutter-md align-top font-body text-body-md text-on-surface'

function Who({ name, id }: { name: string | null; id: string | null }) {
  if (name) return <span>{name}</span>
  return <span className="text-on-surface-variant">{id ? 'Usuario desconocido' : 'Sistema'}</span>
}

export function ChangesTable({ rows, timeZone }: { rows: readonly AuditLogEntry[]; timeZone?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse">
        <caption className="sr-only">Bitácora de cambios, del más reciente al más antiguo</caption>
        <thead className="border-b border-outline-variant">
          <tr>
            <th scope="col" className={th}>Fecha y hora</th>
            <th scope="col" className={th}>Usuario</th>
            <th scope="col" className={th}>Acción</th>
            <th scope="col" className={th}>Detalle</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {rows.map((row) => (
            <tr key={row.id}>
              <td className={`${td} whitespace-nowrap font-mono text-mono-md tabular-nums`}>{formatWhen(row.occurred_at, timeZone)}</td>
              <td className={td}><Who name={row.user_name} id={row.user_id} /></td>
              <td className={td}>
                <span className="font-title text-title-md">{actionLabel(row.action)}</span>
                <span className="block font-label text-label-md text-on-surface-variant">{entityLabel(row.auditable_type)}</span>
              </td>
              <td className={td}>
                <ul className="flex flex-col gap-gutter-xs">
                  {changesOf(row).map((change) => (
                    <li key={change.field} className="font-body text-body-md">
                      <span className="font-label text-label-md text-on-surface-variant">{fieldLabel(change.field)}:</span>{' '}
                      {change.before !== null ? (
                        <>
                          <span className="text-on-surface-variant line-through">{change.before}</span> → {change.after}
                        </>
                      ) : (
                        change.after
                      )}
                    </li>
                  ))}
                </ul>
                {row.reason ? <p className="mt-gutter-xs font-label text-label-md text-on-surface-variant">Motivo: {row.reason}</p> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function SecurityTable({ rows, timeZone }: { rows: readonly SecurityEventEntry[]; timeZone?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse">
        <caption className="sr-only">Eventos de seguridad, del más reciente al más antiguo</caption>
        <thead className="border-b border-outline-variant">
          <tr>
            <th scope="col" className={th}>Fecha y hora</th>
            <th scope="col" className={th}>Usuario</th>
            <th scope="col" className={th}>Evento</th>
            <th scope="col" className={th}>Severidad</th>
            <th scope="col" className={th}>IP</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant">
          {rows.map((row) => {
            const detail = eventDetail(row)

            return (
              <tr key={row.id}>
                <td className={`${td} whitespace-nowrap font-mono text-mono-md tabular-nums`}>{formatWhen(row.occurred_at, timeZone)}</td>
                <td className={td}><Who name={row.user_name} id={row.user_id} /></td>
                <td className={td}>
                  <span className="font-title text-title-md">{eventLabel(row.type)}</span>
                  {detail ? <span className="block font-label text-label-md text-on-surface-variant">{detail}</span> : null}
                </td>
                <td className={td}><Badge tone={severityTone(row.severity)}>{SEVERITY_LABELS[row.severity]}</Badge></td>
                <td className={`${td} font-mono text-mono-md`}>{row.ip ?? '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
