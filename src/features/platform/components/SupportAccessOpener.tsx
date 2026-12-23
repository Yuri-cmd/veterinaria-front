import { useState, type FormEvent } from 'react'
import { useSession } from '../../../shared/auth'
import { Alert, Button, FormField, Input, Select } from '../../../shared/ui'
import { platformMessage, useOpenSupportAccess, type PlatformClinic } from '../api'

const MIN_REASON = 15

const DURATIONS = [
  { value: '15', label: '15 minutos' },
  { value: '30', label: '30 minutos' },
  { value: '60', label: '1 hora' },
  { value: '120', label: '2 horas' },
]

/** Acceso de emergencia (R6): solo lectura, con motivo visible para la clínica y vencimiento. Avisa a su administración. */
export function SupportAccessOpener({ clinic }: { clinic: PlatformClinic }) {
  const current = useSession().data?.support_access
  const open = useOpenSupportAccess()
  const [reason, setReason] = useState('')
  const [minutes, setMinutes] = useState('60')
  const valid = reason.trim().length >= MIN_REASON

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid || open.isPending) return
    open.mutate({ organization_id: clinic.id, reason: reason.trim(), minutes: Number(minutes) }, { onSuccess: () => setReason('') })
  }

  if (current) {
    return (
      <section aria-label="Acceso de emergencia" className="flex flex-col gap-gutter-xs rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md">
        <h3 className="font-title text-title-md text-on-surface">Acceso de emergencia</h3>
        <p className="font-body text-body-md text-on-surface-variant">
          Ya tienes un acceso vigente a {current.organization_name}. Termínalo desde el aviso de arriba antes de abrir otro.
        </p>
      </section>
    )
  }

  return (
    <form onSubmit={submit} aria-label="Acceso de emergencia" className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md">
      <div className="flex flex-col gap-gutter-xs">
        <h3 className="font-title text-title-md text-on-surface">Acceso de emergencia</h3>
        <p className="font-body text-body-md text-on-surface-variant">
          Solo para ayudar a la clínica. Entras en solo lectura, el motivo lo ve la administración de {clinic.name} y se le avisa de inmediato.
        </p>
      </div>
      {open.isError && <Alert tone="error">{platformMessage(open.error)}</Alert>}
      {open.isSuccess && <Alert tone="info">Acceso abierto. Verás el aviso de soporte en la parte de arriba.</Alert>}
      <div className="grid items-start gap-gutter-md sm:grid-cols-[1fr_12rem]">
        <FormField label="Motivo" hint={`Mínimo ${MIN_REASON} letras. Ejemplo: Ticket 4821: revisar por qué no se emiten recetas.`}>
          {(controlProps) => <Input {...controlProps} value={reason} onChange={(event) => setReason(event.target.value)} />}
        </FormField>
        <FormField label="Duración">
          {(controlProps) => <Select {...controlProps} value={minutes} onChange={setMinutes} options={DURATIONS} />}
        </FormField>
      </div>
      <div className="flex justify-end">
        <Button type="submit" variant="danger" disabled={!valid || open.isPending}>
          Abrir acceso de solo lectura
        </Button>
      </div>
    </form>
  )
}
