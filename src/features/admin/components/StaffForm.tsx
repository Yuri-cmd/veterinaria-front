import { useState, type FormEvent } from 'react'
import { Alert, Button, CheckboxField, FormField, Input, Select, StepForm } from '../../../shared/ui'
import type { CatalogItem, LinkableUser, StaffInput, StaffMember } from '../api'
import { fieldErrors, formMessage } from '../errors'

interface StaffFormProps {
  member?: StaffMember
  documentTypes: CatalogItem[]
  specialties: CatalogItem[]
  /** Usuarios de acceso sin ficha; se ofrecen para vincular. Vacío si quien edita no puede verlos. */
  linkableUsers?: LinkableUser[]
  pending: boolean
  error: unknown
  onSubmit: (input: StaffInput) => void
  onCancel: () => void
}

/** Alta (en dos pasos: datos de la persona → puesto) o edición (una página). La colegiatura se registra después, desde su detalle. */
const NO_USER = ''

export function StaffForm({ member, documentTypes, specialties, linkableUsers = [], pending, error, onSubmit, onCancel }: StaffFormProps) {
  const [fullName, setFullName] = useState(member?.full_name ?? '')
  const [documentType, setDocumentType] = useState(member?.document_type ?? '')
  const [documentNumber, setDocumentNumber] = useState(member?.document_number ?? '')
  const [jobTitle, setJobTitle] = useState(member?.job_title ?? '')
  const [hiredAt, setHiredAt] = useState(member?.hired_at ?? '')
  const [chosen, setChosen] = useState<string[]>(member?.specialties ?? [])
  const [userId, setUserId] = useState(member?.user?.id ?? NO_USER)
  const errors = fieldErrors(error)
  const message = formMessage(error)
  const identityValid = fullName.trim().length >= 3 && documentType !== '' && documentNumber.trim().length >= 1

  const toggle = (code: string) => setChosen((current) => (current.includes(code) ? current.filter((entry) => entry !== code) : [...current, code]))
  const input = (): StaffInput => ({
    full_name: fullName.trim(),
    document_type: documentType,
    document_number: documentNumber.trim(),
    job_title: jobTitle.trim() === '' ? null : jobTitle.trim(),
    hired_at: hiredAt === '' ? null : hiredAt,
    specialties: chosen,
    // En el alta solo se manda si se eligió; al editar siempre, para poder desvincular.
    ...(member || userId !== NO_USER ? { user_id: userId === NO_USER ? null : userId } : {}),
  })

  const accessOptions = [
    { value: NO_USER, label: 'Sin acceso al sistema' },
    ...(member?.user && !linkableUsers.some((user) => user.id === member.user?.id)
      ? [{ value: member.user.id, label: `${member.user.name} (${member.user.email})` }]
      : []),
    ...linkableUsers.map((user) => ({ value: user.id, label: `${user.name} (${user.email})` })),
  ]

  const identityFields = (
    <div className="grid items-start gap-gutter-md sm:grid-cols-2">
      <FormField label="Nombre completo" error={errors.full_name}>
        {(controlProps) => <Input {...controlProps} value={fullName} onChange={(event) => setFullName(event.target.value)} />}
      </FormField>
      <div className="hidden sm:block" aria-hidden="true" />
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
    </div>
  )

  const jobFields = (
    <>
      <div className="grid items-start gap-gutter-md sm:grid-cols-2">
        <FormField label="Cargo" error={errors.job_title}>
          {(controlProps) => <Input {...controlProps} value={jobTitle} onChange={(event) => setJobTitle(event.target.value)} />}
        </FormField>
        <FormField label="Fecha de ingreso" error={errors.hired_at}>
          {(controlProps) => <Input {...controlProps} type="date" value={hiredAt} onChange={(event) => setHiredAt(event.target.value)} />}
        </FormField>
      </div>
      {(linkableUsers.length > 0 || member?.user) && (
        <FormField
          label="Acceso al sistema"
          hint="Si esta persona también usa el sistema, elige su cuenta para unirla a su ficha."
          error={errors.user_id}
        >
          {(controlProps) => <Select {...controlProps} value={userId} onChange={setUserId} options={accessOptions} />}
        </FormField>
      )}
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
    </>
  )

  if (!member) {
    return (
      <StepForm
        title="Nuevo personal"
        submitLabel="Registrar persona"
        pending={pending}
        message={message}
        errors={errors}
        onCancel={onCancel}
        onSubmit={() => onSubmit(input())}
        steps={[
          { label: 'Persona', valid: identityValid, errorFields: ['full_name', 'document_type', 'document_number'], content: identityFields },
          { label: 'Puesto', valid: true, errorFields: ['job_title', 'hired_at', 'specialties', 'user_id'], content: jobFields },
        ]}
      />
    )
  }

  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        if (identityValid && !pending) onSubmit(input())
      }}
      aria-label={`Editar a ${member.full_name}`}
      className="flex flex-col gap-gutter-lg rounded-lg border border-primary bg-surface-container-lowest p-gutter-md"
    >
      <h3 className="font-title text-title-md text-on-surface">{`Editar a ${member.full_name}`}</h3>
      {message && <Alert tone="error">{message}</Alert>}
      {identityFields}
      {jobFields}
      <div className="flex flex-wrap justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!identityValid || pending}>
          Guardar
        </Button>
      </div>
    </form>
  )
}
