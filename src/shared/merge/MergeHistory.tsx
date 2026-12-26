import { useState } from 'react'
import { Alert, Badge, Button } from '../ui'
import { MOVED_LABEL, mergeMessage, useMergeHistory, useMergeMutations, type MergeEntity } from './api'

interface MergeHistoryProps {
  entity: MergeEntity
  recordId: string
  /** Quien tiene el permiso de fusión de esta entidad también puede deshacerla. */
  canUndo: boolean
}

const dateFormat = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric' })

/** Fusiones de este registro, con lo que se movió y la opción de deshacerlas. No muestra nada si no hubo ninguna. */
export function MergeHistory({ entity, recordId, canUndo }: MergeHistoryProps) {
  const history = useMergeHistory(entity, recordId, canUndo)
  const { undo } = useMergeMutations()
  const [confirming, setConfirming] = useState<string | null>(null)
  const logs = history.data ?? []
  if (logs.length === 0) return null
  const message = mergeMessage(undo.error)

  return (
    <section aria-label="Historial de fusiones" className="flex flex-col gap-gutter-xs border-t border-outline-variant pt-gutter-md">
      <h4 className="font-title text-title-md text-on-surface">Fusiones</h4>
      {message && <Alert tone="error">{message}</Alert>}
      <ul className="flex flex-col gap-gutter-sm font-body text-body-md">
        {logs.map((log) => {
          const moved = Object.entries(log.moved).map(([table, count]) => `${count} ${MOVED_LABEL[table] ?? table}`)
          return (
            <li key={log.id} className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <span className="flex flex-col">
                <span className="text-on-surface">
                  {log.survivor_id === recordId ? `Se fusionó «${log.merged_label ?? 'otro registro'}» en esta ficha` : 'Esta ficha se fusionó con otra'} · {dateFormat.format(new Date(log.created_at))}
                </span>
                <span className="text-on-surface-variant">
                  {log.reason}
                  {moved.length > 0 ? ` · Se movió: ${moved.join(', ')}` : ''}
                </span>
              </span>
              {log.undone ? (
                <Badge>Deshecha</Badge>
              ) : confirming === log.id ? (
                <span className="flex items-center gap-gutter-xs">
                  <span className="text-on-surface-variant">¿Deshacer?</span>
                  <Button size="sm" variant="danger-ghost" disabled={undo.isPending} onClick={() => undo.mutate(log.id, { onSuccess: () => setConfirming(null) })}>
                    Sí, deshacer
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                    No
                  </Button>
                </span>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => setConfirming(log.id)}>
                  Deshacer
                </Button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
