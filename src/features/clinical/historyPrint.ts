import { escapeHtml } from '../../shared/print'
import type { Encounter, EncounterFormDefinition, HistoryExport } from './api'
import { answerText } from './answers'
import { doseUnitLabel } from './prescriptionsApi'
import { describeVitals } from './vitals'

const date = (iso: string) => new Date(iso).toLocaleDateString('es-PE', { dateStyle: 'long' })
const dateTime = (iso: string) => new Date(iso).toLocaleString('es-PE', { dateStyle: 'long', timeStyle: 'short' })

function section(title: string, body: string): string {
  return body.trim() === '' ? '' : `<h4>${escapeHtml(title)}</h4>${body}`
}

const text = (value: string | null) => (value && value.trim() !== '' ? `<p>${escapeHtml(value).replace(/\n/g, '<br>')}</p>` : '')

function encounterHtml(encounter: Encounter, definition: EncounterFormDefinition): string {
  const labels: Record<string, string> = { ...definition.general, ...definition.systems }
  const anamnesis = Object.entries(definition.anamnesis)
    .filter(([key]) => encounter.anamnesis[key])
    .map(([key, label]) => `<p><strong>${escapeHtml(label)}:</strong> ${escapeHtml(encounter.anamnesis[key] ?? '')}</p>`)
    .join('')
  const exam = Object.entries(encounter.exam)
  const abnormal = exam.filter(([, entry]) => entry.status === 'abnormal').map(([key, entry]) => `<li><strong>${escapeHtml(labels[key.split('.')[1] ?? ''] ?? key)}:</strong> ${escapeHtml(entry.finding ?? 'Anormal')}</li>`)
  const normal = exam.filter(([, entry]) => entry.status === 'normal').map(([key]) => labels[key.split('.')[1] ?? ''] ?? key)
  const notEvaluated = exam.filter(([, entry]) => entry.status === 'not_evaluated').length
  const examHtml =
    (abnormal.length > 0 ? `<p><strong>Anormal</strong></p><ul>${abnormal.join('')}</ul>` : '') +
    (normal.length > 0 ? `<p><strong>Normal:</strong> ${escapeHtml(normal.join(', '))}</p>` : '') +
    (notEvaluated > 0 ? `<p class="muted">${notEvaluated} ${notEvaluated === 1 ? 'ítem' : 'ítems'} sin evaluar.</p>` : '')
  const extras = (encounter.forms ?? [])
    .map((form) => {
      const rows = form.fields.filter((field) => field.value !== null).map((field) => `<li><strong>${escapeHtml(field.label)}:</strong> ${escapeHtml(answerText(field, field.value ?? ''))}</li>`)
      return section(form.name, rows.length > 0 ? `<ul>${rows.join('')}</ul>` : '')
    })
    .join('')
  const diagnoses = encounter.diagnoses.map((row) => `<li>${escapeHtml(row.diagnosis.name)} · ${escapeHtml(row.type_label)}${row.is_primary ? ' (principal)' : ''}</li>`).join('')
  const vitals = encounter.vitals.map((reading) => `<li>${escapeHtml(dateTime(reading.measured_at))} · ${escapeHtml(describeVitals(reading))}</li>`).join('')
  const addenda = encounter.addenda
    .map((addendum) => `<li><strong>${escapeHtml(dateTime(addendum.created_at))}${addendum.author ? ` · ${escapeHtml(addendum.author)}` : ''}</strong> — ${escapeHtml(addendum.reason)}<br>${escapeHtml(addendum.body)}</li>`)
    .join('')

  return `<article>
  <h3>${escapeHtml(date(encounter.occurred_at))} · ${escapeHtml(encounter.kind_label)} <span class="muted">(${escapeHtml(encounter.code)})</span></h3>
  <p class="muted">Atendió: ${escapeHtml(encounter.staff?.name ?? '—')}${encounter.is_late ? ' · Registro tardío' : ''}</p>
  ${section('Motivo', text(encounter.reason))}
  ${section('Anamnesis', anamnesis)}
  ${section('Signos vitales', vitals ? `<ul>${vitals}</ul>` : '')}
  ${section('Examen físico', examHtml)}
  ${extras}
  ${section('Evaluación', text(encounter.assessment))}
  ${section('Diagnósticos', diagnoses ? `<ul>${diagnoses}</ul>` : '')}
  ${section('Plan', text(encounter.plan))}
  ${section('Resumen de cierre', text(encounter.closing_summary))}
  ${section('Adendas', addenda ? `<ul>${addenda}</ul>` : '')}
</article>`
}

function prescriptionsHtml(prescriptions: NonNullable<HistoryExport['prescriptions']>): string {
  if (prescriptions.length === 0) return ''
  const list = prescriptions.map((prescription) => {
    const items = prescription.items.map((item) => {
      const every = item.frequency_hours === null ? '' : ` cada ${item.frequency_hours} h`
      const days = item.duration_days === null ? '' : ` por ${item.duration_days} días`
      return `<li><strong>${escapeHtml(item.medication ?? 'Medicamento')}</strong> · ${escapeHtml(`${item.dose_amount} ${doseUnitLabel(item.dose_unit)}${every}${days} · ${item.route}`)}${item.instructions ? `<br>${escapeHtml(item.instructions)}` : ''}</li>`
    })
    return `<p><strong>${escapeHtml(prescription.code ?? '')}${prescription.version > 1 ? ` v${prescription.version}` : ''}</strong> · ${escapeHtml(date(prescription.issued_at))} · ${escapeHtml(prescription.prescriber ?? '—')}</p><ul>${items.join('')}</ul>`
  })
  return `<article><h3>Recetas emitidas</h3>${list.join('')}</article>`
}

/** Documento imprimible (o «Guardar como PDF» desde el diálogo de impresión) con las consultas cerradas del paciente. */
export function buildHistoryHtml(data: HistoryExport, definition: EncounterFormDefinition): string {
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Historia clínica de ${escapeHtml(data.patient.name ?? 'paciente')}</title>
<style>
  @page { size: A4; margin: 16mm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 12px; color: #181d1b; line-height: 1.45; }
  h1 { margin: 0 0 2px; font-size: 20px; }
  h3 { margin: 0 0 2px; font-size: 14px; }
  h4 { margin: 10px 0 2px; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: #005e53; }
  p { margin: 2px 0; }
  ul { margin: 2px 0; padding-left: 18px; }
  .muted { color: #5b6662; }
  .head { border-bottom: 2px solid #005e53; padding-bottom: 8px; margin-bottom: 12px; }
  article { break-inside: avoid-page; padding: 10px 0; border-bottom: 1px solid #bdc9c5; }
  .foot { margin-top: 14px; font-size: 10px; color: #5b6662; }
</style></head>
<body>
  <div class="head">
    <h1>Historia clínica de ${escapeHtml(data.patient.name ?? 'paciente')}</h1>
    <p class="muted">${escapeHtml(data.patient.code ?? '')} · ${escapeHtml([data.patient.species, data.patient.breed].filter(Boolean).join(' · '))}</p>
    <p class="muted">Motivo de la exportación: ${escapeHtml(data.reason)}</p>
  </div>
  ${data.encounters.map((encounter) => encounterHtml(encounter, definition)).join('\n')}
  ${prescriptionsHtml(data.prescriptions ?? [])}
  <p class="foot">Generado el ${escapeHtml(dateTime(data.generated_at))}${data.generated_by ? ` por ${escapeHtml(data.generated_by)}` : ''}. Incluye solo consultas cerradas y recetas vigentes; no incluye notas restringidas. Copia de consulta: no es un documento emitido ni firmado.</p>
</body></html>`
}
