import { useState } from 'react'
import { usePermissions } from '../../../shared/auth'
import { Badge, Button, CheckboxField, FormField, Input, Modal, Select, Spinner } from '../../../shared/ui'
import { useAgendaServices, useFacilityTypes, useServiceMutations, type AgendaService, type FacilityTypes, type ServiceInput } from '../api'
import { fieldErrors } from '../errors'
import { FormShell } from './FacilityForms'

const NO_RESOURCE = ''

interface ServiceFormProps {
  service?: AgendaService
  types: FacilityTypes | undefined
  pending: boolean
  error: unknown
  onSubmit: (input: ServiceInput) => void
  onCancel: () => void
}

/** Alta o edición de un servicio agendable: cuánto dura, cuánto se prepara después y qué espacio ocupa. */
function ServiceForm({ service, types, pending, error, onSubmit, onCancel }: ServiceFormProps) {
  const [name, setName] = useState(service?.name ?? '')
  const [duration, setDuration] = useState(String(service?.duration_minutes ?? 30))
  const [buffer, setBuffer] = useState(String(service?.buffer_minutes ?? 0))
  const [resourceType, setResourceType] = useState(service?.resource_type ?? NO_RESOURCE)
  const [active, setActive] = useState(service?.is_active ?? true)
  const errors = fieldErrors(error)
  const durationNumber = Number(duration)
  const bufferNumber = Number(buffer)
  const valid =
    name.trim().length >= 3 && Number.isInteger(durationNumber) && durationNumber >= 5 && durationNumber <= 480 && Number.isInteger(bufferNumber) && bufferNumber >= 0 && bufferNumber <= 120

  return (
    <FormShell
      title={service ? `Editar servicio ${service.name}` : 'Nuevo servicio'}
      error={error}
      pending={pending}
      valid={valid}
      onCancel={onCancel}
      onSubmit={() =>
        onSubmit({
          name: name.trim(),
          duration_minutes: durationNumber,
          buffer_minutes: bufferNumber,
          resource_type: resourceType === NO_RESOURCE ? null : resourceType,
          ...(service ? { is_active: active } : {}),
        })
      }
    >
      <FormField label="Nombre" error={errors.name}>
        {(controlProps) => <Input {...controlProps} value={name} onChange={(event) => setName(event.target.value)} />}
      </FormField>
      <FormField label="Espacio que ocupa" hint="Si lo eliges, la agenda no cruza dos citas en el mismo espacio." error={errors.resource_type}>
        {(controlProps) => (
          <Select
            {...controlProps}
            value={resourceType}
            onChange={setResourceType}
            options={[{ value: NO_RESOURCE, label: 'Ninguno en particular' }, ...(types?.resource_types ?? [])]}
          />
        )}
      </FormField>
      <FormField label="Duración (minutos)" hint="Entre 5 y 480." error={errors.duration_minutes}>
        {(controlProps) => <Input {...controlProps} inputMode="numeric" value={duration} onChange={(event) => setDuration(event.target.value)} />}
      </FormField>
      <FormField label="Preparación después (minutos)" hint="Tiempo para limpiar o preparar antes de la siguiente cita." error={errors.buffer_minutes}>
        {(controlProps) => <Input {...controlProps} inputMode="numeric" value={buffer} onChange={(event) => setBuffer(event.target.value)} />}
      </FormField>
      {service && <CheckboxField label="Servicio activo" checked={active} onChange={(event) => setActive(event.target.checked)} />}
    </FormShell>
  )
}

/** Lo que se puede agendar en la clínica: servicios con su duración, su preparación y el espacio que usan. */
export function ServicesPanel() {
  const canManage = usePermissions().can('scheduling.service.manage')
  const services = useAgendaServices()
  const types = useFacilityTypes().data
  const mutations = useServiceMutations()
  const [editing, setEditing] = useState<{ service?: AgendaService } | null>(null)

  const close = () => {
    mutations.create.reset()
    mutations.update.reset()
    setEditing(null)
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <p className="font-body text-body-md text-on-surface-variant">Lo que recepción puede agendar, cuánto dura cada cosa y qué espacio ocupa.</p>
        {canManage && !editing && (
          <Button
            onClick={() => {
              mutations.create.reset()
              setEditing({})
            }}
          >
            Nuevo servicio
          </Button>
        )}
      </header>

      {editing && (
        <Modal label={editing.service ? `Editar ${editing.service.name}` : 'Nuevo servicio'} onClose={close}>
          <ServiceForm
            key={editing.service?.id ?? 'nuevo'}
            service={editing.service}
            types={types}
            pending={mutations.create.isPending || mutations.update.isPending}
            error={editing.service ? mutations.update.error : mutations.create.error}
            onCancel={close}
            onSubmit={(input) => {
              const done = { onSuccess: close }
              if (editing.service) mutations.update.mutate({ service: editing.service, changes: input }, done)
              else mutations.create.mutate(input, done)
            }}
          />
        </Modal>
      )}

      {services.isPending ? (
        <Spinner />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
          <table className="w-full text-left font-body text-body-md">
            <caption className="sr-only">Servicios agendables</caption>
            <thead className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm">Servicio</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Duración</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Espacio</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Estado</th>
                {canManage && (
                  <th scope="col" className="px-gutter-md py-gutter-sm">
                    <span className="sr-only">Acciones</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {(services.data ?? []).map((service) => (
                <tr key={service.id}>
                  <td className="px-gutter-md py-gutter-sm text-on-surface">{service.name}</td>
                  <td className="px-gutter-md py-gutter-sm tabular-nums">
                    {service.duration_minutes} min
                    {service.buffer_minutes > 0 && <span className="text-on-surface-variant"> + {service.buffer_minutes} de preparación</span>}
                  </td>
                  <td className="px-gutter-md py-gutter-sm">{service.resource_type_label ?? <span className="text-on-surface-variant">—</span>}</td>
                  <td className="px-gutter-md py-gutter-sm">
                    <Badge tone={service.is_active ? 'success' : 'neutral'}>{service.is_active ? 'Activo' : 'Inactivo'}</Badge>
                  </td>
                  {canManage && (
                    <td className="px-gutter-md py-gutter-xs text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Editar ${service.name}`}
                        onClick={() => {
                          mutations.update.reset()
                          setEditing({ service })
                        }}
                      >
                        Editar
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="font-label text-label-md text-on-surface-variant">Un servicio desactivado deja de ofrecerse al agendar, pero las citas que ya lo usan se conservan.</p>
    </div>
  )
}
