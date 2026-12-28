import { FormField, SegmentedControl, Textarea, type SegmentedOption } from '../../../shared/ui'
import type { EncounterFormDefinition, ExamEntry, ExamStatus } from '../api'

interface ExamPanelProps {
  definition: EncounterFormDefinition
  values: Record<string, ExamEntry>
  readOnly: boolean
  onChange: (key: string, change: Partial<ExamEntry>) => void
}

const OPTIONS: readonly SegmentedOption[] = [
  { value: 'not_evaluated', label: 'No evaluado', tone: 'neutral' },
  { value: 'normal', label: 'Normal' },
  { value: 'abnormal', label: 'Anormal', tone: 'danger' },
]

/** Examen físico: cada ítem es «no evaluado» hasta que alguien lo examina. Si es anormal, se describe el hallazgo. */
export function ExamPanel({ definition, values, readOnly, onChange }: ExamPanelProps) {
  const group = (section: 'general' | 'system', title: string, items: Record<string, string>) => (
    <section aria-label={title} className="flex flex-col gap-gutter-sm">
      <h3 className="font-title text-title-md text-on-surface">{title}</h3>
      <ul className="flex flex-col divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-container-lowest">
        {Object.entries(items).map(([item, label]) => {
          const key = `${section}.${item}`
          const entry = values[key]
          const status: ExamStatus = entry?.status ?? 'not_evaluated'
          return (
            <li key={key} className="flex flex-col gap-gutter-sm p-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="font-title text-title-md text-on-surface">{label}</span>
                <SegmentedControl
                  label={`Resultado de ${label}`}
                  options={OPTIONS}
                  value={status}
                  disabled={readOnly}
                  onChange={(next) => onChange(key, { status: next as ExamStatus })}
                />
              </div>
              {status === 'abnormal' && (
                <FormField label={`Hallazgo en ${label}`} hint="Describe lo que encontraste.">
                  {(controlProps) => (
                    <Textarea
                      {...controlProps}
                      rows={2}
                      disabled={readOnly}
                      value={entry?.finding ?? ''}
                      onChange={(event) => onChange(key, { finding: event.target.value })}
                    />
                  )}
                </FormField>
              )}
              {status !== 'abnormal' && entry?.finding && <p className="font-body text-body-md text-on-surface-variant">{entry.finding}</p>}
            </li>
          )
        })}
      </ul>
    </section>
  )

  return (
    <div className="flex flex-col gap-gutter-lg">
      {group('general', 'Examen general', definition.general)}
      {group('system', 'Examen por sistemas', definition.systems)}
    </div>
  )
}
