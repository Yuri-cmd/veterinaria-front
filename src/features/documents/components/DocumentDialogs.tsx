import { useState } from 'react'
import { Alert, Button, CheckboxField, FormField, Input, Select, Textarea } from '../../../shared/ui'
import { documentMessage, useDocumentMutations, useDocumentTemplates, type DocumentSigner, type DocumentTemplate, type PatientDocument } from '../api'
import { SignaturePad } from './SignaturePad'

const CATEGORIES = [
  { value: 'consent', label: 'Consentimiento' },
  { value: 'report', label: 'Informe' },
  { value: 'certificate', label: 'Constancia o certificado' },
  { value: 'other', label: 'Otro' },
]

function Actions({ onCancel, busy, disabled, label, onClick }: { onCancel: () => void; busy: boolean; disabled?: boolean; label: string; onClick: () => void }) {
  return (
    <div className="flex justify-end gap-gutter-sm">
      <Button variant="secondary" onClick={onCancel}>
        Cancelar
      </Button>
      <Button disabled={busy || disabled} onClick={onClick}>
        {label}
      </Button>
    </div>
  )
}

export function NewDocumentForm({ patientId, onDone }: { patientId: string; onDone: () => void }) {
  const templates = useDocumentTemplates()
  const { create } = useDocumentMutations()
  const [templateId, setTemplateId] = useState('')
  const [detail, setDetail] = useState('')
  const options = [{ value: '', label: 'Elige una plantilla' }, ...(templates.data ?? []).filter((template) => template.is_active).map((template) => ({ value: template.id, label: template.name }))]

  return (
    <div className="flex flex-col gap-gutter-md">
      <h2 className="font-title text-title-lg text-on-surface">Nuevo documento</h2>
      <Select aria-label="Plantilla" options={options} value={templateId} onChange={setTemplateId} />
      <FormField label="Detalle (opcional)">{(controlProps) => <Textarea {...controlProps} rows={4} value={detail} onChange={(event) => setDetail(event.target.value)} />}</FormField>
      {create.isError && <Alert tone="error">{documentMessage(create.error)}</Alert>}
      <Actions onCancel={onDone} busy={create.isPending} disabled={templateId === ''} label="Crear borrador" onClick={() => create.mutate({ patient_id: patientId, template_id: templateId, detail }, { onSuccess: onDone })} />
    </div>
  )
}

export function EditDocumentForm({ document, onDone }: { document: PatientDocument; onDone: () => void }) {
  const { update } = useDocumentMutations()
  const [body, setBody] = useState(document.body)

  return (
    <div className="flex flex-col gap-gutter-md">
      <h2 className="font-title text-title-lg text-on-surface">Editar borrador · {document.title}</h2>
      <FormField label="Texto del documento">{(controlProps) => <Textarea {...controlProps} rows={14} value={body} onChange={(event) => setBody(event.target.value)} />}</FormField>
      {update.isError && <Alert tone="error">{documentMessage(update.error)}</Alert>}
      <Actions onCancel={onDone} busy={update.isPending} disabled={body.trim() === ''} label="Guardar" onClick={() => update.mutate({ id: document.id, body, lock_version: document.lock_version }, { onSuccess: onDone })} />
    </div>
  )
}

export function SignForm({ document, signers, onDone }: { document: PatientDocument; signers: DocumentSigner[]; onDone: () => void }) {
  const { sign } = useDocumentMutations()
  const [signer, setSigner] = useState(signers[0]?.client_id ?? '')
  const [image, setImage] = useState('')

  if (signers.length === 0) return <Alert tone="info">Este paciente no tiene un responsable vigente que pueda autorizar. Regístralo en la pestaña Responsables de su ficha.</Alert>

  return (
    <div className="flex flex-col gap-gutter-md">
      <h2 className="font-title text-title-lg text-on-surface">Firmar · {document.title}</h2>
      <p className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-outline-variant p-gutter-md font-body text-body-md text-on-surface">{document.body}</p>
      <Select aria-label="Quién firma" options={signers.map((option) => ({ value: option.client_id, label: option.name }))} value={signer} onChange={setSigner} />
      <SignaturePad onChange={setImage} />
      {sign.isError && <Alert tone="error">{documentMessage(sign.error)}</Alert>}
      <Actions onCancel={onDone} busy={sign.isPending} disabled={image === ''} label="Guardar firma" onClick={() => sign.mutate({ id: document.id, client_id: signer, image }, { onSuccess: onDone })} />
    </div>
  )
}

export function VoidForm({ document, onDone }: { document: PatientDocument; onDone: () => void }) {
  const { voidDocument } = useDocumentMutations()
  const [reason, setReason] = useState('')

  return (
    <div className="flex flex-col gap-gutter-md">
      <h2 className="font-title text-title-lg text-on-surface">Anular documento</h2>
      <p className="font-body text-body-md text-on-surface-variant">{document.code} quedará anulado; no se borra.</p>
      <FormField label="Motivo">{(controlProps) => <Input {...controlProps} value={reason} onChange={(event) => setReason(event.target.value)} />}</FormField>
      {voidDocument.isError && <Alert tone="error">{documentMessage(voidDocument.error)}</Alert>}
      <Actions onCancel={onDone} busy={voidDocument.isPending} disabled={reason.trim().length < 5} label="Anular documento" onClick={() => voidDocument.mutate({ id: document.id, reason }, { onSuccess: onDone })} />
    </div>
  )
}

export function TemplateForm({ template, onDone }: { template: DocumentTemplate | null; onDone: () => void }) {
  const { saveTemplate } = useDocumentMutations()
  const [name, setName] = useState(template?.name ?? '')
  const [category, setCategory] = useState(template?.category ?? 'consent')
  const [body, setBody] = useState(template?.body ?? '')
  const [signature, setSignature] = useState(template?.requires_signature ?? false)
  const [credential, setCredential] = useState(template?.requires_credential ?? false)
  const [active, setActive] = useState(template?.is_active ?? true)

  return (
    <div className="flex flex-col gap-gutter-md">
      <h2 className="font-title text-title-lg text-on-surface">{template ? 'Editar plantilla' : 'Nueva plantilla'}</h2>
      <FormField label="Nombre">{(controlProps) => <Input {...controlProps} value={name} onChange={(event) => setName(event.target.value)} />}</FormField>
      <Select aria-label="Tipo de documento" options={CATEGORIES} value={category} onChange={setCategory} />
      <FormField label="Texto">{(controlProps) => <Textarea {...controlProps} rows={12} value={body} onChange={(event) => setBody(event.target.value)} />}</FormField>
      <p className="font-body text-body-md text-on-surface-variant">
        Se rellenan solos: {'{{paciente}}, {{especie}}, {{tutor}}, {{tutor_documento}}, {{profesional}}, {{fecha}}, {{clinica}}, {{sede}}, {{detalle}}'}.
      </p>
      <CheckboxField label="La firma el tutor" checked={signature} onChange={(event) => setSignature(event.target.checked)} />
      <CheckboxField label="Solo la emite un profesional con credencial" checked={credential} onChange={(event) => setCredential(event.target.checked)} />
      {template && <CheckboxField label="Plantilla activa" checked={active} onChange={(event) => setActive(event.target.checked)} />}
      {saveTemplate.isError && <Alert tone="error">{documentMessage(saveTemplate.error)}</Alert>}
      <Actions
        onCancel={onDone}
        busy={saveTemplate.isPending}
        disabled={name.trim() === '' || body.trim() === ''}
        label="Guardar plantilla"
        onClick={() => saveTemplate.mutate({ id: template?.id, name, category, body, requires_signature: signature, requires_credential: credential, is_active: active }, { onSuccess: onDone })}
      />
    </div>
  )
}
