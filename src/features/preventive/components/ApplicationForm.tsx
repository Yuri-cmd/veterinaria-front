import { useState } from 'react'
import { PatientAlertList, usePatientAlerts } from '../../../shared/patients'
import { ApiError } from '../../../shared/api'
import { CheckboxField, FormField, Input, Select, Textarea } from '../../../shared/ui'
import { preventiveMessage, usePreventiveMutations, useProducts, type PreventiveRecord } from '../api'
import { todayInClinic } from '../dates'
import { FormShell } from './FormShell'

const EMPTY = { lot: '', expires_on: '', dose: '', route: '', site: '', notes: '', next_due_on: '' }

export function ApplicationForm({ record, onDone }: { record: PreventiveRecord; onDone: () => void }) {
  const products = useProducts()
  const { apply } = usePreventiveMutations()
  const alerts = usePatientAlerts(record.patient.id)
  const [productId, setProductId] = useState('')
  const [protocolId, setProtocolId] = useState('')
  const [appliedOn, setAppliedOn] = useState(todayInClinic)
  const [external, setExternal] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const [fields, setFields] = useState(EMPTY)
  const set = (name: keyof typeof EMPTY) => (event: { target: { value: string } }) => setFields((current) => ({ ...current, [name]: event.target.value }))

  const options = (products.data ?? []).filter((item) => item.is_active && (item.species.length === 0 || item.species.includes(record.patient.species)))
  const product = options.find((item) => item.id === productId)
  const protocols = (product?.protocols ?? []).filter((item) => item.is_active && item.species === record.patient.species)
  const reacted = record.applications.some((item) => item.product_id === productId && !item.voided && item.reactions.length > 0)
  const needsReaction = reacted || (apply.error instanceof ApiError && apply.error.code === 'previous_reaction')

  const submit = () =>
    apply.mutate(
      {
        patient_id: record.patient.id,
        product_id: productId,
        protocol_id: protocolId || null,
        applied_on: appliedOn,
        lot: fields.lot || null,
        expires_on: fields.expires_on || null,
        dose: fields.dose || null,
        route: fields.route || null,
        site: fields.site || null,
        is_external: external,
        notes: fields.notes || null,
        next_due_on: fields.next_due_on || null,
        acknowledge_reaction: acknowledged,
      },
      { onSuccess: onDone },
    )

  return (
    <FormShell title="Registrar aplicación" submitLabel="Guardar aplicación" busy={apply.isPending} disabled={productId === '' || (needsReaction && !external && !acknowledged)} error={apply.isError ? preventiveMessage(apply.error) : null} onCancel={onDone} onSubmit={submit}>
      <PatientAlertList alerts={alerts.data ?? []} />
      <Select
        aria-label="Producto"
        value={productId}
        onChange={(value) => {
          setProductId(value)
          setProtocolId('')
        }}
        options={[{ value: '', label: 'Elige el producto' }, ...options.map((item) => ({ value: item.id, label: `${item.name} (${item.kind_label})` }))]}
      />
      {products.data && options.length === 0 && <p className="font-body text-body-md text-on-surface-variant">No hay productos para esta especie. La dirección médica los crea en Vacunas → Catálogo y protocolos.</p>}
      {protocols.length > 0 && (
        <Select aria-label="Protocolo" value={protocolId} onChange={setProtocolId} options={[{ value: '', label: 'Sin protocolo' }, ...protocols.map((item) => ({ value: item.id, label: item.name }))]} />
      )}
      {needsReaction && !external && (
        <div role="alert" className="flex flex-col gap-gutter-xs rounded-lg bg-error-container p-gutter-md text-on-error-container">
          <p className="font-label text-label-lg">Este paciente ya tuvo una reacción a este producto.</p>
          <CheckboxField label="Lo revisé y decido aplicarlo" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />
        </div>
      )}
      <CheckboxField label="Se aplicó en otro lugar (antecedente que declara el tutor)" checked={external} onChange={(event) => setExternal(event.target.checked)} />
      <div className="grid gap-gutter-md sm:grid-cols-2">
        <FormField label="Fecha de aplicación">{(props) => <Input {...props} type="date" max={todayInClinic()} value={appliedOn} onChange={(event) => setAppliedOn(event.target.value)} />}</FormField>
        <FormField label="Dosis (ej. 1 ml)">{(props) => <Input {...props} value={fields.dose} onChange={set('dose')} />}</FormField>
        <FormField label="Lote">{(props) => <Input {...props} value={fields.lot} onChange={set('lot')} />}</FormField>
        <FormField label="Vencimiento del lote">{(props) => <Input {...props} type="date" value={fields.expires_on} onChange={set('expires_on')} />}</FormField>
        <FormField label="Vía">{(props) => <Input {...props} placeholder={product?.route ?? 'Ej. subcutánea'} value={fields.route} onChange={set('route')} />}</FormField>
        <FormField label="Lugar del cuerpo">{(props) => <Input {...props} value={fields.site} onChange={set('site')} />}</FormField>
        <FormField label="Próximo refuerzo (opcional)">{(props) => <Input {...props} type="date" min={appliedOn} value={fields.next_due_on} onChange={set('next_due_on')} />}</FormField>
      </div>
      <p className="font-body text-body-md text-on-surface-variant">Si dejas el próximo refuerzo vacío, se sugiere según el protocolo elegido.</p>
      <FormField label="Notas (opcional)">{(props) => <Textarea {...props} rows={2} value={fields.notes} onChange={set('notes')} />}</FormField>
    </FormShell>
  )
}
