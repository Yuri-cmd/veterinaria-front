import { useState, type FormEvent } from 'react'
import { Alert, Button, FormField, Input, Select, SegmentedControl, StepForm, Switch } from '../../../shared/ui'
import type { CatalogOption } from '../../../shared/catalogs'
import {
  clientFieldErrors,
  clientMessage,
  duplicatesOf,
  useDuplicateCheck,
  type Channel,
  type Client,
  type ClientInput,
  type ClientKind,
  type ContactInput,
  type ContactType,
} from '../api'
import { CHANNEL_LABEL, CONTACT_LABEL, KIND_LABEL } from '../labels'
import { DuplicateNotice } from './DuplicateNotice'

interface ClientFormProps {
  client?: Client
  documentTypes: CatalogOption[]
  departments: CatalogOption[]
  pending: boolean
  error: unknown
  onSubmit: (input: ClientInput, acknowledgeDuplicates: boolean) => void
  onCancel: () => void
}

const NO_CHANNEL = ''
const CONTACT_TYPES: ContactType[] = ['phone', 'whatsapp', 'email']

interface ContactRow {
  type: ContactType
  value: string
}

/** Alta en tres pasos (datos → contacto → preferencias) o edición en una sola página. Avisa de posibles duplicados al escribir. */
export function ClientForm({ client, documentTypes, departments, pending, error, onSubmit, onCancel }: ClientFormProps) {
  const [kind, setKind] = useState<ClientKind>(client?.kind ?? 'person')
  const [fullName, setFullName] = useState(client?.full_name ?? '')
  const [tradeName, setTradeName] = useState(client?.trade_name ?? '')
  // Cada tipo conserva su propio documento: pasar de Persona a Empresa y volver no borra lo escrito.
  const [personDocumentType, setPersonDocumentType] = useState(client && client.kind === 'person' ? client.document_type : 'dni')
  const [personNumber, setPersonNumber] = useState(client && client.kind === 'person' ? client.document_number : '')
  const [companyNumber, setCompanyNumber] = useState(client && client.kind === 'company' ? client.document_number : '')
  const documentType = kind === 'company' ? 'ruc' : personDocumentType
  const documentNumber = kind === 'company' ? companyNumber : personNumber
  const setDocumentType = setPersonDocumentType
  const setDocumentNumber = kind === 'company' ? setCompanyNumber : setPersonNumber
  const [contacts, setContacts] = useState<ContactRow[]>(
    client && client.contacts.length > 0 ? client.contacts.map((contact) => ({ type: contact.type, value: contact.value })) : [{ type: 'phone', value: '' }],
  )
  const firstAddress = client?.addresses[0]
  const [addressLine, setAddressLine] = useState(firstAddress?.line ?? '')
  const [department, setDepartment] = useState(firstAddress?.ubigeo_code ?? '')
  const [channel, setChannel] = useState<string>(client?.preferred_channel ?? NO_CHANNEL)
  const [schedule, setSchedule] = useState(client?.preferred_schedule ?? '')
  const [operational, setOperational] = useState(client?.operational_opt_in ?? true)
  const [marketing, setMarketing] = useState(client?.marketing_opt_in ?? false)

  const errors = clientFieldErrors(error)
  const message = clientMessage(error)
  const duplicates = duplicatesOf(error)

  const cleanContacts: ContactInput[] = contacts
    .filter((row) => row.value.trim() !== '')
    .map((row, index) => ({ type: row.type, value: row.value.trim(), is_primary: contacts.findIndex((entry) => entry.type === row.type && entry.value.trim() !== '') === index }))

  const input = (): ClientInput => ({
    kind,
    full_name: fullName.trim(),
    trade_name: tradeName.trim() === '' ? null : tradeName.trim(),
    document_type: kind === 'company' ? 'ruc' : documentType,
    document_number: documentNumber.trim(),
    preferred_channel: channel === NO_CHANNEL ? null : (channel as Channel),
    preferred_schedule: schedule.trim() === '' ? null : schedule.trim(),
    operational_opt_in: operational,
    marketing_opt_in: marketing,
    contacts: cleanContacts,
    addresses: addressLine.trim() === '' ? [] : [{ line: addressLine.trim(), ubigeo_code: department === '' ? null : department, is_primary: true }],
  })

  const live = useDuplicateCheck({
    full_name: fullName,
    document_type: kind === 'company' ? 'ruc' : documentType,
    document_number: documentNumber,
    contacts: cleanContacts,
    ...(client ? { ignore_id: client.id } : {}),
  })
  const similar = client ? [] : (live.data ?? [])

  const identityValid = fullName.trim().length >= 3 && documentNumber.trim() !== ''
  const setContact = (index: number, patch: Partial<ContactRow>) => setContacts((rows) => rows.map((row, position) => (position === index ? { ...row, ...patch } : row)))

  const identityFields = (
    <>
      <SegmentedControl
        label="Tipo de cliente"
        value={kind}
        onChange={(value) => setKind(value as ClientKind)}
        options={(Object.keys(KIND_LABEL) as ClientKind[]).map((value) => ({ value, label: KIND_LABEL[value] }))}
      />
      <div className="grid items-start gap-gutter-md sm:grid-cols-2">
        <FormField label={kind === 'company' ? 'Razón social' : 'Nombre completo'} error={errors.full_name}>
          {(controlProps) => <Input {...controlProps} value={fullName} onChange={(event) => setFullName(event.target.value)} />}
        </FormField>
        <FormField label="Nombre comercial (opcional)" error={errors.trade_name}>
          {(controlProps) => <Input {...controlProps} value={tradeName} onChange={(event) => setTradeName(event.target.value)} />}
        </FormField>
        {kind === 'person' ? (
          <FormField label="Tipo de documento" error={errors.document_type}>
            {(controlProps) => (
              <Select
                {...controlProps}
                value={documentType}
                onChange={setDocumentType}
                options={documentTypes.filter((item) => item.code !== 'ruc').map((item) => ({ value: item.code, label: item.name }))}
              />
            )}
          </FormField>
        ) : (
          <div className="hidden sm:block" aria-hidden="true" />
        )}
        <FormField label={kind === 'company' ? 'RUC' : 'Número de documento'} error={errors.document_number ?? errors.ruc}>
          {(controlProps) => <Input {...controlProps} inputMode="numeric" value={documentNumber} onChange={(event) => setDocumentNumber(event.target.value)} />}
        </FormField>
      </div>
      {similar.length > 0 && <DuplicateNotice candidates={similar} />}
    </>
  )

  const contactFields = (
    <>
      <div className="flex flex-col gap-gutter-sm">
        {contacts.map((row, index) => (
          <div key={index} className="grid items-start gap-gutter-sm sm:grid-cols-[10rem_1fr_auto]">
            <FormField label="Tipo">
              {(controlProps) => (
                <Select
                  {...controlProps}
                  value={row.type}
                  onChange={(value) => setContact(index, { type: value as ContactType })}
                  options={CONTACT_TYPES.map((value) => ({ value, label: CONTACT_LABEL[value] }))}
                />
              )}
            </FormField>
            <FormField label={`${CONTACT_LABEL[row.type]} ${index + 1}`} error={errors[`contacts.${index}.value`]}>
              {(controlProps) => (
                <Input
                  {...controlProps}
                  type={row.type === 'email' ? 'email' : 'tel'}
                  value={row.value}
                  onChange={(event) => setContact(index, { value: event.target.value })}
                />
              )}
            </FormField>
            {contacts.length > 1 && (
              <div className="sm:mt-[1.75rem]">
                <Button variant="danger-ghost" size="sm" onClick={() => setContacts((rows) => rows.filter((_, position) => position !== index))}>
                  Quitar
                </Button>
              </div>
            )}
          </div>
        ))}
        <div>
          <Button variant="secondary" size="sm" onClick={() => setContacts((rows) => [...rows, { type: 'phone', value: '' }])}>
            Agregar otro contacto
          </Button>
        </div>
      </div>
      <div className="grid items-start gap-gutter-md sm:grid-cols-2">
        <FormField label="Dirección (opcional)" error={errors['addresses.0.line']}>
          {(controlProps) => <Input {...controlProps} value={addressLine} onChange={(event) => setAddressLine(event.target.value)} />}
        </FormField>
        <FormField label="Departamento" error={errors['addresses.0.ubigeo_code']}>
          {(controlProps) => (
            <Select
              {...controlProps}
              value={department}
              onChange={setDepartment}
              placeholder="Elige un departamento"
              options={departments.map((item) => ({ value: item.code, label: item.name }))}
            />
          )}
        </FormField>
      </div>
    </>
  )

  const preferenceFields = (
    <>
      <div className="grid items-start gap-gutter-md sm:grid-cols-2">
        <FormField label="¿Cómo prefiere que le escribamos?" error={errors.preferred_channel}>
          {(controlProps) => (
            <Select
              {...controlProps}
              value={channel}
              onChange={setChannel}
              options={[{ value: NO_CHANNEL, label: 'Sin preferencia' }, ...(Object.keys(CHANNEL_LABEL) as Channel[]).map((value) => ({ value, label: CHANNEL_LABEL[value] }))]}
            />
          )}
        </FormField>
        <FormField label="Horario preferido (opcional)" error={errors.preferred_schedule}>
          {(controlProps) => <Input {...controlProps} placeholder="Ej.: en las tardes" value={schedule} onChange={(event) => setSchedule(event.target.value)} />}
        </FormField>
      </div>
      <div className="flex flex-col gap-gutter-sm">
        <label className="flex items-center justify-between gap-gutter-md font-body text-body-md text-on-surface">
          <span>Avisos de sus citas y resultados</span>
          <Switch aria-label="Avisos de citas y resultados" checked={operational} onChange={setOperational} />
        </label>
        <label className="flex items-center justify-between gap-gutter-md font-body text-body-md text-on-surface">
          <span>Promociones y novedades</span>
          <Switch aria-label="Promociones y novedades" checked={marketing} onChange={setMarketing} />
        </label>
      </div>
    </>
  )

  if (!client) {
    return (
      <StepForm
        title="Nuevo cliente"
        submitLabel="Registrar cliente"
        pending={pending}
        message={message}
        errors={errors}
        summary={duplicates.length > 0 ? <DuplicateNotice candidates={duplicates} blocking onConfirm={() => onSubmit(input(), true)} pending={pending} /> : undefined}
        onCancel={onCancel}
        onSubmit={() => onSubmit(input(), false)}
        steps={[
          { label: 'Datos', valid: identityValid, errorFields: ['full_name', 'trade_name', 'document_type', 'document_number', 'ruc'], content: identityFields },
          { label: 'Contacto', valid: true, errorFields: ['contacts', 'addresses.0.line', 'addresses.0.ubigeo_code'], content: contactFields },
          { label: 'Preferencias', valid: true, errorFields: ['preferred_channel', 'preferred_schedule'], content: preferenceFields },
        ]}
      />
    )
  }

  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault()
        if (identityValid && !pending) onSubmit(input(), false)
      }}
      aria-label={`Editar a ${client.full_name}`}
      className="flex flex-col gap-gutter-lg rounded-lg border border-primary bg-surface-container-lowest p-gutter-md"
    >
      <h3 className="font-title text-title-md text-on-surface">{`Editar a ${client.full_name}`}</h3>
      {message && <Alert tone="error">{message}</Alert>}
      {identityFields}
      {contactFields}
      {preferenceFields}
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

