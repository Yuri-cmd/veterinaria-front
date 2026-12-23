import { useState, type FormEvent } from 'react'
import { Alert, Button, CheckboxField, FormField, Input, Select } from '../../../shared/ui'
import type { CatalogItem, StaffInput, StaffMember } from '../api'
import { fieldErrors, formMessage } from '../errors'

interface StaffFormProps {
  member?: StaffMember
  documentTypes: CatalogItem[]
  specialties: CatalogItem[]
  pending: boolean
  error: unknown
  onSubmit: (input: StaffInput) => void
  onCancel: () => void
}

/** Alta o edición de una persona del personal. La colegiatura se registra después, desde su detalle. */
export function StaffForm({ member, documentTypes, specialties, pending, error, onSubmit, onCancel }: StaffFormProps) {
  const [fullName, setFullName] = useState(member?.full_name ?? '')
  const [documentType, setDocumentType] = useState(member?.document_type ?? '')
  const [documentNumber, setDocumentNumber] = useState(member?.document_number ?? '')
  const [jobTitle, setJobTitle] = useState(member?.job_title ?? '')
  const [hiredAt, setHiredAt] = useState(member?.hired_at ?? '')
  const [chosen, setChosen] = useState<string[]>(member?.specialties ?? [])
  const errors = fieldErrors(error)
  const message = formMessage(error)
  const valid = fullName.trim().length >= 3 && documentType !== '' && documentNumber.trim().length >= 1

  const toggle = (code: string) => setChosen((current) => (current.includes(code) ? current.filter((entry) => entry !== code) : [...current, code]))

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid || pending) return
    onSubmit({
      full_name: fullName.trim(),
      document_type: documentType,
      document_number: documentNumber.trim(),
      job_title: jobTitle.trim() === '' ? null : jobTitle.trim(),
      hired_at: hiredAt === '' ? null : hiredAt,
      specialties: chosen,
    })
  }

  return (
    <form
      onSubmit={submit}
      aria-label={member ? `Editar a ${member.full_name}` : 'Nuevo personal'}
      className="flex flex-col gap-gutter-md rounded-lg border border-primary bg-surface-container-lowest p-gutter-md"
    >
      <h3 className="font-title text-title-md text-on-surface">{member ? `Editar a ${member.full_name}` : 'Nuevo personal'}</h3>
      {message && <Alert tone="error">{message}</Alert>}
      <div className="grid gap-gutter-md sm:grid-cols-2">
        <FormField label="Nombre completo" error={errors.full_name}>
          {(controlProps) => <Input {...controlProps} value={fullName} onChange={(event) => setFullName(event.target.value)} />}
        </FormField>
        <FormField label="Cargo" error={errors.job_title}>
          {(controlProps) => <Input {...controlProps} value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} />}
        </FormField>
        <FormField label="Tipo de documento" error={errors.document_type}>
          {(controlProps) => (
            <Select
              {...controlProps}
              value={documentType}
              onChange={setDocumentType}
              placeholder="Elige un tipo"
              options={documentTypes.map((item) => ({ value: item.code, label: item.name }))}
            />
          )}
        </FormField>
        <FormField label="Número de documento" error={errors.document_number}>
          {(controlProps) => <Input {...controlProps} value={documentNumber} onChange={(event) => setDocumentNumber(event.target.value)} />}
        </FormField>
        <FormField label="Fecha de ingreso" error={errors.hired_at}>
          {(controlProps) => <Input {...controlProps} type="date" value={hiredAt} onChange={(event) => setHiredAt(event.target.value)} />}
        </FormField>
      </div>

      {specialties.length > 0 && (
        <fieldset className="flex flex-col gap-gutter-sm">
          <legend className="font-label text-label-lg text-on-surface">Especialidades</legend>
          <div className="flex flex-wrap gap-x-gutter-lg gap-y-gutter-sm">
            {specialties.map((item) => (
              <CheckboxField key={item.code} label={item.name} checked={chosen.includes(item.code)} onChange={() => toggle(item.code)} />
            ))}
          </div>
          {errors.specialties && <p className="font-label text-label-md text-error">{errors.specialties}</p>}
        </fieldset>
      )}

      <div className="flex gap-gutter-sm">
        <Button type="submit" disabled={!valid || pending}>
          Guardar
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
