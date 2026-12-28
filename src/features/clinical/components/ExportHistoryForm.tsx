import { useState, type FormEvent } from 'react'
import { fieldErrors, formMessage } from '../../../shared/api'
import { printHtml } from '../../../shared/print'
import { Alert, Button, FormField, Input } from '../../../shared/ui'
import { useEncounterForm, useHistoryExport } from '../api'
import { buildHistoryHtml } from '../historyPrint'

/** Pide el motivo, lo deja en el registro de accesos y abre el diálogo de impresión (ahí se imprime o se guarda como PDF). */
export function ExportHistoryForm({ patientId, onDone, onCancel }: { patientId: string; onDone: () => void; onCancel: () => void }) {
  const exporter = useHistoryExport(patientId)
  const definition = useEncounterForm()
  const [reason, setReason] = useState('')
  const errors = fieldErrors(exporter.error)
  const message = formMessage(exporter.error)
  const valid = reason.trim().length >= 5 && definition.data !== undefined

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid || exporter.isPending || !definition.data) return
    const form = definition.data
    exporter.mutate(reason.trim(), {
      onSuccess: (data) => {
        printHtml(buildHistoryHtml(data, form))
        onDone()
      },
    })
  }

  return (
    <form aria-label="Exportar historia clínica" onSubmit={submit} className="flex w-[min(92vw,34rem)] flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">Exportar la historia clínica</h2>
      <p className="font-body text-body-md text-on-surface-variant">
        Se abre el diálogo de impresión, donde puedes imprimirla o guardarla como PDF. Incluye solo las consultas cerradas, sin notas restringidas. Queda registrado quién la exportó y por qué.
      </p>
      {message && <Alert tone="error">{message}</Alert>}
      <FormField label="Motivo de la exportación" hint="Por ejemplo: traslado a otra clínica, pedido del tutor." error={errors.reason}>
        {(controlProps) => <Input {...controlProps} autoFocus value={reason} onChange={(event) => setReason(event.target.value)} />}
      </FormField>
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!valid || exporter.isPending}>
          Exportar
        </Button>
      </div>
    </form>
  )
}
