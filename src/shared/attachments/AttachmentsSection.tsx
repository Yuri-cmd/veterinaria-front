import { useState } from 'react'
import { ApiError } from '../api'
import { usePermissions } from '../auth'
import { Alert, Badge, Button, FormField, Input, Modal, Select, Spinner } from '../ui'
import { downloadUrl, useAttachmentMutations, useAttachments, type Attachment } from './api'

const CATEGORIES = [
  { value: 'photo', label: 'Foto' },
  { value: 'image', label: 'Imagen diagnóstica' },
  { value: 'result', label: 'Resultado' },
  { value: 'report', label: 'Informe externo' },
  { value: 'other', label: 'Otro' },
]

const when = (iso: string) => new Date(iso).toLocaleDateString('es-PE', { dateStyle: 'medium' })
const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)
const message = (error: unknown) => (error instanceof ApiError ? (error.errors.file?.[0] ?? error.message) : 'No se pudo completar la operación. Inténtalo de nuevo.')

function UploadForm({ patientId, encounterId, followUpId, onDone }: { patientId: string; encounterId?: string; followUpId?: string; onDone: () => void }) {
  const { upload } = useAttachmentMutations()
  const [file, setFile] = useState<File | null>(null)
  const [category, setCategory] = useState('photo')
  const [note, setNote] = useState('')

  const submit = () => {
    if (!file) return
    const form = new FormData()
    form.set('patient_id', patientId)
    if (encounterId) form.set('encounter_id', encounterId)
    if (followUpId) form.set('follow_up_id', followUpId)
    form.set('category', category)
    if (note.trim() !== '') form.set('note', note.trim())
    form.set('file', file)
    upload.mutate(form, { onSuccess: onDone })
  }

  return (
    <div className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">Subir archivo</h2>
      <FormField label="Archivo (foto, PDF o DICOM)">
        {(controlProps) => <Input {...controlProps} type="file" accept="image/jpeg,image/png,image/webp,application/pdf,.dcm" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />}
      </FormField>
      <Select aria-label="Tipo de archivo" options={CATEGORIES} value={category} onChange={setCategory} />
      <FormField label="Nota (opcional)">{(controlProps) => <Input {...controlProps} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />}</FormField>
      {upload.isError && <Alert tone="error">{message(upload.error)}</Alert>}
      <div className="flex justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button disabled={!file || upload.isPending} onClick={submit}>
          {upload.isPending ? 'Subiendo…' : 'Subir'}
        </Button>
      </div>
    </div>
  )
}

function VoidForm({ attachment, onDone }: { attachment: Attachment; onDone: () => void }) {
  const { voidFile } = useAttachmentMutations()
  const [reason, setReason] = useState('')

  return (
    <div className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">Anular archivo</h2>
      <p className="font-body text-body-md text-on-surface-variant">{attachment.name} quedará marcado como anulado; no se borra.</p>
      <FormField label="Motivo">{(controlProps) => <Input {...controlProps} value={reason} onChange={(event) => setReason(event.target.value)} />}</FormField>
      {voidFile.isError && <Alert tone="error">{message(voidFile.error)}</Alert>}
      <div className="flex justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button disabled={reason.trim().length < 5 || voidFile.isPending} onClick={() => voidFile.mutate({ id: attachment.id, reason }, { onSuccess: onDone })}>
          Anular archivo
        </Button>
      </div>
    </div>
  )
}

/** Archivos del paciente; dentro de una consulta o de un seguimiento, solo los de ese registro. */
export function AttachmentsSection({ patientId, encounterId, followUpId }: { patientId: string; encounterId?: string; followUpId?: string }) {
  const { can } = usePermissions()
  const files = useAttachments(patientId, encounterId, followUpId)
  const [uploading, setUploading] = useState(false)
  const [voiding, setVoiding] = useState<Attachment | null>(null)

  return (
    <section aria-label="Archivos adjuntos" className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-md">
        <h2 className="font-title text-title-md text-on-surface">Archivos adjuntos</h2>
        {can('clinical.encounter.edit') && (
          <Button variant="secondary" size="sm" onClick={() => setUploading(true)}>
            + Subir archivo
          </Button>
        )}
      </div>
      {files.isLoading ? (
        <Spinner />
      ) : files.isError ? (
        <Alert tone="error">No se pudieron cargar los archivos.</Alert>
      ) : (files.data ?? []).length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Sin archivos.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-outline-variant">
          {(files.data ?? []).map((file) => (
            <li key={file.id} className="flex flex-wrap items-center justify-between gap-gutter-md py-gutter-sm font-body text-body-md text-on-surface">
              <div className="flex flex-col">
                <span className={file.voided_at ? 'line-through' : ''}>{file.name}</span>
                <span className="text-on-surface-variant">
                  {file.category_label} · {size(file.size)} · {when(file.created_at)}
                  {file.note ? ` · ${file.note}` : ''}
                  {file.void_reason ? ` · Anulado: ${file.void_reason}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-gutter-sm">
                {file.scan_status === 'clean' ? (
                  <a className="text-primary underline" href={downloadUrl(file.id)} target="_blank" rel="noopener" aria-label={`Abrir ${file.name}`}>
                    Abrir
                  </a>
                ) : (
                  <Badge tone="warning">{file.scan_label}</Badge>
                )}
                {!file.voided_at && can('clinical.encounter.edit') && (
                  <Button variant="ghost" size="sm" aria-label={`Anular ${file.name}`} onClick={() => setVoiding(file)}>
                    Anular
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {uploading && (
        <Modal label="Subir archivo" onClose={() => setUploading(false)}>
          <UploadForm patientId={patientId} encounterId={encounterId} followUpId={followUpId} onDone={() => setUploading(false)} />
        </Modal>
      )}
      {voiding && (
        <Modal label="Anular archivo" onClose={() => setVoiding(null)}>
          <VoidForm attachment={voiding} onDone={() => setVoiding(null)} />
        </Modal>
      )}
    </section>
  )
}
