import { FormField, Input, SegmentedControl, Select } from '../../../shared/ui'
import { answerText } from '../answers'
import type { ExtraForm } from '../api'

interface ExtraFieldsProps {
  forms: ExtraForm[]
  /** Lo escrito que aún no se guardó, por «formulario.campo». */
  pending: Record<string, string>
  readOnly: boolean
  onChange: (key: string, value: string) => void
}

const YES_NO = [
  { value: 'yes', label: 'Sí' },
  { value: 'no', label: 'No' },
]

/** Campos adicionales que la clínica definió para esta especie, especialidad o tipo de consulta. */
export function ExtraFields({ forms, pending, readOnly, onChange }: ExtraFieldsProps) {
  return forms.map((form) => (
    <section key={form.id} aria-label={form.name} className="flex flex-col gap-gutter-sm">
      <h3 className="font-title text-title-md text-on-surface">{form.name}</h3>
      <div className="grid gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md md:grid-cols-2">
        {form.fields.map((field) => {
          const key = `${form.id}.${field.key}`
          const value = pending[key] ?? field.value ?? ''
          const label = `${field.label}${field.unit ? ` (${field.unit})` : ''}`

          if (readOnly) {
            return (
              <p key={key} className="font-body text-body-md text-on-surface">
                <span className="block text-on-surface-variant">{field.label}</span>
                {value === '' ? 'Sin responder' : answerText(field, value)}
              </p>
            )
          }
          if (field.type === 'yesno') {
            return (
              <div key={key} className="flex flex-col items-start gap-gutter-xs">
                <span className="font-label text-label-lg text-on-surface">{label}</span>
                <SegmentedControl label={field.label} options={YES_NO} value={value || null} onChange={(next) => onChange(key, next)} />
              </div>
            )
          }
          return (
            <FormField key={key} label={label} hint={field.required ? 'Necesario para cerrar.' : undefined}>
              {(controlProps) =>
                field.type === 'choice' ? (
                  <Select
                    {...controlProps}
                    value={value}
                    onChange={(next) => onChange(key, next)}
                    options={[{ value: '', label: 'Sin responder' }, ...field.options.map((option) => ({ value: option, label: option }))]}
                  />
                ) : (
                  <Input {...controlProps} inputMode={field.type === 'number' ? 'decimal' : undefined} value={value} onChange={(event) => onChange(key, event.target.value)} />
                )
              }
            </FormField>
          )
        })}
      </div>
    </section>
  ))
}
