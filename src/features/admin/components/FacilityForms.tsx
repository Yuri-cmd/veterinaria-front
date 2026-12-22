import { useState, type FormEvent } from 'react'
import { Alert, Button, CheckboxField, FormField, Input, Select } from '../../../shared/ui'
import type { Area, AreaInput, FacilityResource, FacilityTypes, ResourceInput } from '../api'
import { fieldErrors, formMessage } from '../errors'

const CODE_PATTERN = /^[A-Z0-9-]+$/

interface FormShellProps {
  title: string
  error: unknown
  pending: boolean
  valid: boolean
  onSubmit: () => void
  onCancel: () => void
  children: React.ReactNode
}

function FormShell({ title, error, pending, valid, onSubmit, onCancel, children }: FormShellProps) {
  const message = formMessage(error)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (valid && !pending) onSubmit()
  }

  return (
    <form
      onSubmit={submit}
      aria-label={title}
      className="flex flex-col gap-gutter-md rounded-lg border border-primary bg-surface-container-lowest p-gutter-md"
    >
      <h3 className="font-title text-title-md text-on-surface">{title}</h3>
      {message && <Alert tone="error">{message}</Alert>}
      <div className="grid gap-gutter-md sm:grid-cols-2">{children}</div>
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

interface AreaFormProps {
  area?: Area
  types: FacilityTypes | undefined
  pending: boolean
  error: unknown
  onSubmit: (input: AreaInput) => void
  onCancel: () => void
}

/** Alta o edición de un área de la sede. El código se guarda en mayúsculas. */
export function AreaForm({ area, types, pending, error, onSubmit, onCancel }: AreaFormProps) {
  const [name, setName] = useState(area?.name ?? '')
  const [code, setCode] = useState(area?.code ?? '')
  const [kind, setKind] = useState(area?.kind ?? '')
  const [active, setActive] = useState(area?.is_active ?? true)
  const errors = fieldErrors(error)
  const valid = name.trim().length >= 2 && CODE_PATTERN.test(code) && kind !== ''

  return (
    <FormShell
      title={area ? `Editar área ${area.name}` : 'Nueva área'}
      error={error}
      pending={pending}
      valid={valid}
      onCancel={onCancel}
      onSubmit={() => onSubmit({ name: name.trim(), code, kind, ...(area ? { is_active: active } : {}) })}
    >
      <FormField label="Nombre" error={errors.name}>
        {(controlProps) => <Input {...controlProps} value={name} onChange={(event) => setName(event.target.value)} />}
      </FormField>
      <FormField label="Código" hint="Mayúsculas, números y guion" error={errors.code}>
        {(controlProps) => <Input {...controlProps} value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} />}
      </FormField>
      <FormField label="Tipo de área" error={errors.kind}>
        {(controlProps) => (
          <Select
            {...controlProps}
            value={kind}
            onChange={setKind}
            placeholder="Elige un tipo"
            options={types?.area_kinds ?? []}
          />
        )}
      </FormField>
      {area && <CheckboxField label="Área activa" checked={active} onChange={(event) => setActive(event.target.checked)} />}
    </FormShell>
  )
}

interface ResourceFormProps {
  resource?: FacilityResource
  areas: Area[]
  types: FacilityTypes | undefined
  pending: boolean
  error: unknown
  onSubmit: (input: ResourceInput) => void
  onCancel: () => void
}

const NO_AREA = ''

/** Alta o edición de un recurso (consultorio, quirófano, cama…). El área es opcional. */
export function ResourceForm({ resource, areas, types, pending, error, onSubmit, onCancel }: ResourceFormProps) {
  const [name, setName] = useState(resource?.name ?? '')
  const [code, setCode] = useState(resource?.code ?? '')
  const [type, setType] = useState(resource?.type ?? '')
  const [areaId, setAreaId] = useState(resource?.area_id ?? NO_AREA)
  const [capacity, setCapacity] = useState(String(resource?.capacity ?? 1))
  const [exclusive, setExclusive] = useState(resource?.is_exclusive ?? true)
  const [active, setActive] = useState(resource?.is_active ?? true)
  const errors = fieldErrors(error)
  const capacityNumber = Number(capacity)
  const valid =
    name.trim().length >= 2 && CODE_PATTERN.test(code) && type !== '' && Number.isInteger(capacityNumber) && capacityNumber >= 1 && capacityNumber <= 500

  return (
    <FormShell
      title={resource ? `Editar recurso ${resource.name}` : 'Nuevo recurso'}
      error={error}
      pending={pending}
      valid={valid}
      onCancel={onCancel}
      onSubmit={() =>
        onSubmit({
          name: name.trim(),
          code,
          type,
          area_id: areaId === NO_AREA ? null : areaId,
          capacity: capacityNumber,
          is_exclusive: exclusive,
          ...(resource ? { is_active: active } : {}),
        })
      }
    >
      <FormField label="Nombre" error={errors.name}>
        {(controlProps) => <Input {...controlProps} value={name} onChange={(event) => setName(event.target.value)} />}
      </FormField>
      <FormField label="Código" hint="Mayúsculas, números y guion" error={errors.code}>
        {(controlProps) => <Input {...controlProps} value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} />}
      </FormField>
      <FormField label="Tipo de recurso" error={errors.type}>
        {(controlProps) => (
          <Select
            {...controlProps}
            value={type}
            onChange={setType}
            placeholder="Elige un tipo"
            options={types?.resource_types ?? []}
          />
        )}
      </FormField>
      <FormField label="Área" error={errors.area_id}>
        {(controlProps) => (
          <Select
            {...controlProps}
            value={areaId}
            onChange={setAreaId}
            options={[{ value: NO_AREA, label: 'Sin área' }, ...areas.map((area) => ({ value: area.id, label: area.name }))]}
          />
        )}
      </FormField>
      <FormField label="Capacidad" hint="De 1 a 500" error={errors.capacity}>
        {(controlProps) => (
          <Input {...controlProps} type="number" min={1} max={500} value={capacity} onChange={(event) => setCapacity(event.target.value)} />
        )}
      </FormField>
      <div className="flex flex-col justify-end gap-gutter-sm">
        <CheckboxField
          label="Uso exclusivo (un paciente a la vez)"
          checked={exclusive}
          onChange={(event) => setExclusive(event.target.checked)}
        />
        {resource && <CheckboxField label="Recurso activo" checked={active} onChange={(event) => setActive(event.target.checked)} />}
      </div>
    </FormShell>
  )
}
