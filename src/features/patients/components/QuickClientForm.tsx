import { useState } from 'react'
import { ApiError } from '../../../shared/api'
import { useCatalog } from '../../../shared/catalogs'
import { candidatesOf, useQuickClient } from '../../../shared/clients'
import { Alert, Button, FormField, Input, SegmentedControl, Select } from '../../../shared/ui'

interface QuickClientFormProps {
  initialName: string
  onCreated: (client: { id: string; full_name: string }) => void
  onCancel: () => void
}

type Kind = 'person' | 'company'

const KIND_OPTIONS = [
  { value: 'person', label: 'Persona' },
  { value: 'company', label: 'Empresa' },
] as const

/**
 * Alta rápida del titular dentro del alta del paciente: persona (DNI, C.E. o pasaporte) o empresa (RUC), con nombre o
 * razón social y teléfono. Lo demás se completa luego en Clientes. Cada tipo conserva su propio número al alternar.
 */
export function QuickClientForm({ initialName, onCreated, onCancel }: QuickClientFormProps) {
  const documentTypes = (useCatalog('document_type').data ?? []).filter((item) => item.code !== 'ruc')
  const create = useQuickClient()
  const [kind, setKind] = useState<Kind>('person')
  const [name, setName] = useState(initialName)
  const [documentType, setDocumentType] = useState('dni')
  const [personNumber, setPersonNumber] = useState('')
  const [companyNumber, setCompanyNumber] = useState('')
  const [phone, setPhone] = useState('')
  const company = kind === 'company'
  const documentNumber = company ? companyNumber : personNumber
  const setDocumentNumber = company ? setCompanyNumber : setPersonNumber

  const errors = create.error instanceof ApiError && create.error.status === 422 ? create.error.errors : {}
  const first = (field: string) => errors[field]?.[0]
  const candidates = candidatesOf(create.error)
  const message = create.error instanceof ApiError && create.error.status !== 422 && candidates.length === 0 ? create.error.message : null
  const valid = name.trim().length >= 3 && documentNumber.trim() !== ''
  const input = { kind, full_name: name.trim(), document_type: company ? 'ruc' : documentType, document_number: documentNumber.trim(), phone }
  const submit = (acknowledgeDuplicates: boolean) => create.mutate({ input, acknowledgeDuplicates }, { onSuccess: onCreated })

  return (
    <div role="group" aria-label="Registrar titular nuevo" className="flex flex-col gap-gutter-md rounded border border-primary bg-surface-container-low p-gutter-md">
      <h4 className="font-title text-title-md text-on-surface">Registrar al titular</h4>
      <SegmentedControl label="Tipo de titular" value={kind} onChange={(value) => setKind(value as Kind)} options={KIND_OPTIONS} />
      {message && <Alert tone="error">{message}</Alert>}
      {candidates.length > 0 && (
        <Alert tone="info">
          <div className="flex flex-col gap-gutter-sm">
            <p className="font-label text-label-lg">Este titular se parece a uno ya registrado.</p>
            <ul className="flex flex-col gap-gutter-xs">
              {candidates.map((candidate) => (
                <li key={candidate.id} className="flex flex-wrap items-center justify-between gap-gutter-sm font-body text-body-md">
                  <span>
                    <strong>{candidate.full_name}</strong> · {candidate.document_number}
                  </span>
                  <Button variant="secondary" size="sm" onClick={() => onCreated({ id: candidate.id, full_name: candidate.full_name })}>
                    Usar a {candidate.full_name}
                  </Button>
                </li>
              ))}
            </ul>
            <div>
              <Button variant="secondary" size="sm" disabled={create.isPending} onClick={() => submit(true)}>
                {company ? 'Es otra empresa, crear de todos modos' : 'Es otra persona, crear de todos modos'}
              </Button>
            </div>
          </div>
        </Alert>
      )}
      <div className="grid items-start gap-gutter-md sm:grid-cols-2">
        <FormField label={company ? 'Razón social' : 'Nombre completo del titular'} error={first('full_name')}>
          {(controlProps) => <Input {...controlProps} value={name} onChange={(event) => setName(event.target.value)} />}
        </FormField>
        <FormField label="Teléfono (opcional)" error={first('contacts.0.value')}>
          {(controlProps) => <Input {...controlProps} type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />}
        </FormField>
        {!company && (
          <FormField label="Tipo de documento" error={first('document_type')}>
            {(controlProps) => <Select {...controlProps} value={documentType} onChange={setDocumentType} options={documentTypes.map((item) => ({ value: item.code, label: item.name }))} />}
          </FormField>
        )}
        <FormField label={company ? 'RUC' : 'Número de documento'} error={first('document_number')}>
          {(controlProps) => <Input {...controlProps} inputMode="numeric" value={documentNumber} onChange={(event) => setDocumentNumber(event.target.value)} />}
        </FormField>
      </div>
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button disabled={!valid || create.isPending} onClick={() => submit(false)}>
          Registrar y usar como titular
        </Button>
      </div>
    </div>
  )
}
