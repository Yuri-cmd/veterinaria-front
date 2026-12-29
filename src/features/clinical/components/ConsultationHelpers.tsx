import { useState } from 'react'
import { Alert, Button, FormField, Input, Modal, Select } from '../../../shared/ui'
import { clinicalMessage } from '../api'
import { useEncounterTemplates, useTemplateMutations } from '../templatesApi'

interface ConsultationHelpersProps {
  /** Textos escritos hoy en la consulta, por campo: lo que se guardaría como plantilla. */
  current: Record<string, string>
  onApply: (fields: Record<string, string>) => void
  onCopyPrevious: () => void
  copying: boolean
  /** Hay cambios sin guardar: copiar esperaría a que terminen. */
  busy: boolean
}

function SaveTemplateForm({ fields, onDone }: { fields: Record<string, string>; onDone: () => void }) {
  const { save } = useTemplateMutations()
  const [name, setName] = useState('')

  return (
    <div className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
      <h2 className="font-title text-title-lg text-on-surface">Guardar como plantilla</h2>
      <p className="font-body text-body-md text-on-surface-variant">
        Se guardan el motivo, la anamnesis, la evaluación y el plan que escribiste. No se guardan el examen ni los diagnósticos. Quita antes los datos propios de este paciente.
      </p>
      <FormField label="Nombre de la plantilla">{(controlProps) => <Input {...controlProps} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />}</FormField>
      {save.isError && <Alert tone="error">{clinicalMessage(save.error) ?? 'No se pudo guardar la plantilla.'}</Alert>}
      <div className="flex justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button disabled={name.trim() === '' || save.isPending} onClick={() => save.mutate({ name, fields }, { onSuccess: onDone })}>
          Guardar plantilla
        </Button>
      </div>
    </div>
  )
}

/** Atajos para no escribir de cero: plantillas de la clínica y copiar de la última consulta. */
export function ConsultationHelpers({ current, onApply, onCopyPrevious, copying, busy }: ConsultationHelpersProps) {
  const templates = useEncounterTemplates(true)
  const { remove } = useTemplateMutations()
  const [selected, setSelected] = useState('')
  const [saving, setSaving] = useState(false)
  const template = (templates.data ?? []).find((candidate) => candidate.id === selected)
  const options = [{ value: '', label: 'Elige una plantilla' }, ...(templates.data ?? []).map((candidate) => ({ value: candidate.id, label: candidate.name }))]

  return (
    <div role="group" aria-label="Ayudas para escribir" className="flex flex-wrap items-center gap-gutter-sm">
      <div className="w-64">
        <Select aria-label="Plantilla de consulta" options={options} value={selected} onChange={setSelected} />
      </div>
      <Button variant="secondary" size="sm" disabled={!template} onClick={() => template && onApply(template.fields)}>
        Aplicar plantilla
      </Button>
      {template?.can_remove && (
        <Button variant="ghost" size="sm" disabled={remove.isPending} onClick={() => remove.mutate(template.id, { onSuccess: () => setSelected('') })}>
          Quitar plantilla
        </Button>
      )}
      <Button variant="ghost" size="sm" disabled={Object.keys(current).length === 0} onClick={() => setSaving(true)}>
        Guardar como plantilla
      </Button>
      <Button variant="secondary" size="sm" disabled={busy || copying} onClick={onCopyPrevious}>
        Copiar de la última consulta
      </Button>
      {saving && (
        <Modal label="Guardar como plantilla" onClose={() => setSaving(false)}>
          <SaveTemplateForm fields={current} onDone={() => setSaving(false)} />
        </Modal>
      )}
    </div>
  )
}
