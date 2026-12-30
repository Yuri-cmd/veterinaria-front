import { useState } from 'react'
import { ApiError } from '../../../shared/api'
import { Badge, Button, Spinner } from '../../../shared/ui/atoms'
import { Alert } from '../../../shared/ui/molecules'
import { Modal } from '../../../shared/ui/organisms/Modal'
import { useImportBatches, useImportMutations, type ImportBatch } from '../api'

const STATUS = {
  imported: { tone: 'success', label: 'Importado' },
  partially_reverted: { tone: 'warning', label: 'Deshecho en parte' },
  reverted: { tone: 'neutral', label: 'Deshecho' },
} as const

export function BatchList() {
  const batches = useImportBatches()
  const { revert } = useImportMutations()
  const [target, setTarget] = useState<ImportBatch | null>(null)

  const close = () => {
    setTarget(null)
    revert.reset()
  }

  if (batches.isLoading) return <Spinner />
  if (batches.isError) return <Alert tone="error">No se pudo cargar lo importado antes.</Alert>
  if (batches.data?.length === 0) return <p className="font-body text-body-md text-on-surface-variant">Todavía no se ha importado nada.</p>

  return (
    <>
      <ul aria-label="Importaciones anteriores" className="flex flex-col gap-gutter-sm">
        {batches.data?.map((batch) => (
          <li key={batch.id} className="flex flex-wrap items-center justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-title text-title-md text-on-surface">
                {batch.type_label} · {batch.imported === 1 ? '1 importado' : `${batch.imported} importados`}
              </span>
              <span className="font-body text-body-md text-on-surface-variant">
                {[batch.file_name, new Date(batch.created_at).toLocaleString('es-PE', { timeZone: 'America/Lima' }), batch.created_by].filter(Boolean).join(' · ')}
              </span>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <Badge tone={STATUS[batch.status].tone}>{STATUS[batch.status].label}</Badge>
              {batch.status !== 'reverted' && (
                <Button variant="danger-ghost" size="sm" aria-label={`Deshacer ${batch.file_name}`} onClick={() => setTarget(batch)}>
                  Deshacer
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {target && (
        <Modal label="Deshacer importación" onClose={close}>
          <div className="flex w-full max-w-xl flex-col gap-gutter-md rounded-lg bg-surface-container-lowest p-gutter-lg">
            <h2 className="font-title text-title-lg text-on-surface">Deshacer importación</h2>
            {revert.data ? (
              <>
                <Alert tone="info">{revert.data.removed === 1 ? 'Se quitó 1 registro.' : `Se quitaron ${revert.data.removed} registros.`}</Alert>
                {revert.data.kept.length > 0 && (
                  <>
                    <p className="font-body text-body-md text-on-surface">Estos se conservan:</p>
                    <ul className="max-h-60 overflow-y-auto font-body text-body-md text-on-surface-variant">
                      {revert.data.kept.map((row) => (
                        <li key={row.row}>
                          Fila {row.row}: {row.message}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <Button onClick={close}>Entendido</Button>
              </>
            ) : (
              <>
                <p className="font-body text-body-md text-on-surface">
                  Se borrará lo que entró con «{target.file_name}». Lo que ya se haya usado o modificado se conserva.
                </p>
                {revert.isError && <Alert tone="error">{revert.error instanceof ApiError ? revert.error.message : 'No se pudo deshacer.'}</Alert>}
                <div className="flex justify-end gap-gutter-sm">
                  <Button variant="secondary" onClick={close}>Cancelar</Button>
                  <Button variant="danger" disabled={revert.isPending} onClick={() => revert.mutate(target.id)}>
                    {revert.isPending ? 'Deshaciendo…' : 'Sí, deshacer'}
                  </Button>
                </div>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
