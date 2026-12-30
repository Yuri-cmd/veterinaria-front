import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { usePermissions } from '../../../shared/auth'
import { useActiveBranch } from '../../../shared/branch'
import { printHtml } from '../../../shared/print'
import { Alert, Badge, Button, Modal, Spinner } from '../../../shared/ui'
import { documentMessage, fetchDocument, pdfUrl, useDocumentMutations, useDocumentTemplates, usePatientDocuments, type DocumentTemplate, type PatientDocument } from '../api'
import { BranchTextForm, EditDocumentForm, NewDocumentForm, SignForm, TemplateForm, VoidForm } from '../components/DocumentDialogs'
import { buildDocumentHtml } from '../print'

const TONE = { draft: 'neutral', issued: 'warning', signed: 'success', void: 'danger', superseded: 'neutral' } as const
const CARD = 'flex flex-wrap items-center justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md'
const when = (iso: string) => new Date(iso).toLocaleDateString('es-PE', { dateStyle: 'long' })

type Dialog = { kind: 'new' } | { kind: 'edit' | 'sign' | 'void'; document: PatientDocument } | { kind: 'template'; template: DocumentTemplate | null } | { kind: 'branch'; template: DocumentTemplate }

/** Documentos de un paciente (`?paciente=`) o, sin paciente, las plantillas de la clínica. */
export function DocumentsPage() {
  const [params] = useSearchParams()
  const patientId = params.get('paciente')
  const navigate = useNavigate()
  const { can } = usePermissions()
  const { branches } = useActiveBranch()
  const records = usePatientDocuments(patientId)
  const templates = useDocumentTemplates()
  const { issue, discard, replace } = useDocumentMutations()
  const wantsCertificate = params.get('certificado') === 'vacunacion'
  const [dialog, setDialog] = useState<Dialog | null>(wantsCertificate ? { kind: 'new' } : null)
  const close = () => setDialog(null)
  const failed = [issue, discard, replace].find((mutation) => mutation.isError)

  const print = async (document: PatientDocument) => printHtml(buildDocumentHtml(await fetchDocument(document.id)))

  const data = records.data
  const ownIn = (template: DocumentTemplate) =>
    (template.variants ?? []).map((variant) => branches.find((branch) => branch.id === variant.branch_id)?.name).filter(Boolean).join(', ')

  return (
    <section aria-labelledby="documents-title" className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 id="documents-title" className="font-headline text-headline-lg text-on-surface">
            {patientId ? `Documentos de ${data?.patient.name ?? 'paciente'}` : 'Documentos'}
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {patientId ? (data?.patient.code ?? '') : 'Abre la ficha de un paciente y pulsa «Documentos» para emitir uno.'}
          </p>
        </div>
        <div className="flex gap-gutter-sm">
          {!patientId && can('patients.patient.view') && <Button variant="secondary" onClick={() => void navigate('/pacientes')}>Ir a Pacientes</Button>}
          {patientId && <Button onClick={() => setDialog({ kind: 'new' })}>+ Nuevo documento</Button>}
        </div>
      </header>

      {failed && <Alert tone="error">{documentMessage(failed.error)}</Alert>}

      {patientId ? (
        records.isLoading ? (
          <Spinner />
        ) : records.isError || !data ? (
          <Alert tone="error">No se pudieron cargar los documentos.</Alert>
        ) : data.documents.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">Este paciente aún no tiene documentos.</p>
        ) : (
          <ul aria-label="Documentos del paciente" className="flex flex-col gap-gutter-sm">
            {data.documents.map((document) => (
              <li key={document.id} className={CARD}>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-title text-title-md text-on-surface">{document.title}</span>
                  <span className="font-body text-body-md text-on-surface-variant">
                    {document.code ?? 'Sin número todavía'} · {when(document.issued_at ?? document.created_at)}
                    {document.signature ? ` · firmó ${document.signature.signer_name}` : ''}
                    {document.void_reason ? ` · ${document.void_reason}` : ''}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <Badge tone={TONE[document.status]}>{document.status_label}</Badge>
                  {document.status === 'draft' && (
                    <>
                      {/* El certificado de vacunación sale del carné: no se edita a mano. */}
                      {document.category !== 'vaccination' && <Button variant="secondary" size="sm" onClick={() => setDialog({ kind: 'edit', document })}>Editar</Button>}
                      <Button variant="ghost" size="sm" disabled={discard.isPending} onClick={() => discard.mutate(document.id)}>Descartar</Button>
                      {can('documents.document.sign') && <Button size="sm" disabled={issue.isPending} onClick={() => issue.mutate({ id: document.id, lock_version: document.lock_version })}>Emitir</Button>}
                    </>
                  )}
                  {document.status === 'issued' && document.requires_signature && can('documents.document.sign') && <Button size="sm" onClick={() => setDialog({ kind: 'sign', document })}>Firmar</Button>}
                  {document.status === 'draft' ? (
                    <Button variant="secondary" size="sm" onClick={() => void print(document)}>Vista previa</Button>
                  ) : (
                    can('documents.document.create') && (
                      <a className="inline-flex min-h-[36px] items-center rounded-base border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-primary hover:bg-surface-container-low" href={pdfUrl(document.id)} target="_blank" rel="noopener" aria-label={`Ver PDF de ${document.code}`}>
                        Ver PDF
                      </a>
                    )
                  )}
                  {(document.status === 'issued' || document.status === 'signed') && (
                    <>
                      <Button variant="ghost" size="sm" disabled={replace.isPending} onClick={() => replace.mutate(document.id)}>Sustituir</Button>
                      {can('documents.document.void') && <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: 'void', document })}>Anular</Button>}
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )
      ) : (
        <section aria-labelledby="templates-title" className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2 id="templates-title" className="font-title text-title-lg text-on-surface">Plantillas</h2>
            {can('documents.template.manage') && <Button variant="secondary" onClick={() => setDialog({ kind: 'template', template: null })}>+ Nueva plantilla</Button>}
          </div>
          {templates.isLoading ? (
            <Spinner />
          ) : (
            <ul aria-label="Plantillas" className="flex flex-col gap-gutter-sm">
              {(templates.data ?? []).map((template) => (
                <li key={template.id} className={CARD}>
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-title text-title-md text-on-surface">{template.name}</span>
                    <span className="font-body text-body-md text-on-surface-variant">
                      {template.category_label} · versión {template.version}
                      {template.requires_signature ? ' · la firma el tutor' : ''}
                      {ownIn(template) ? ` · texto propio en ${ownIn(template)}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-gutter-sm">
                    {!template.is_active && <Badge tone="neutral">Desactivada</Badge>}
                    {can('documents.template.manage') && branches.length > 1 && (
                      <Button variant="ghost" size="sm" aria-label={`Texto por sede de ${template.name}`} onClick={() => setDialog({ kind: 'branch', template })}>
                        Por sede
                      </Button>
                    )}
                    {can('documents.template.manage') && <Button variant="secondary" size="sm" aria-label={`Editar la plantilla ${template.name}`} onClick={() => setDialog({ kind: 'template', template })}>Editar</Button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {dialog && (
        <Modal label="Documento" onClose={close}>
          {dialog.kind === 'new' && patientId && <NewDocumentForm patientId={patientId} category={wantsCertificate ? 'vaccination' : undefined} onDone={close} />}
          {dialog.kind === 'edit' && <EditDocumentForm document={dialog.document} onDone={close} />}
          {dialog.kind === 'sign' && <SignForm document={dialog.document} signers={data?.signers ?? []} onDone={close} />}
          {dialog.kind === 'void' && <VoidForm document={dialog.document} onDone={close} />}
          {dialog.kind === 'template' && <TemplateForm template={dialog.template} onDone={close} />}
          {dialog.kind === 'branch' && <BranchTextForm template={dialog.template} onDone={close} />}
        </Modal>
      )}
    </section>
  )
}
