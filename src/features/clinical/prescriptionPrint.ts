import { escapeHtml } from '../../shared/print'
import { doseUnitLabel, type Prescription } from './prescriptionsApi'

const fmtDate = (iso: string | null) => (iso === null ? '—' : new Date(iso).toLocaleDateString('es-PE', { dateStyle: 'long' }))

function doseText(item: Prescription['items'][number]): string {
  const base = `${item.dose_amount} ${doseUnitLabel(item.dose_unit)}`
  const total = item.calculation !== null && item.calculation.weight_kg !== null ? ` (${item.calculation.per_dose} ${item.calculation.unit} por toma)` : ''
  const every = item.frequency_hours === null ? '' : `, cada ${item.frequency_hours} horas`
  const days = item.duration_days === null ? '' : `, durante ${item.duration_days} días`

  return `${base}${total}${every}${days}`
}

/** La concentración con que se recetó; las recetas anteriores a guardarla usan la del catálogo. */
const concentrationOf = (item: { concentration?: string | null; medication: { concentration: string | null } | null }) => item.concentration ?? item.medication?.concentration ?? null

/** Documento imprimible de una receta emitida (A5 vertical). Todo texto de la persona va escapado. */
export function buildPrescriptionHtml(prescription: Prescription, patientName: string | null, clinicName: string | null): string {
  const rows = prescription.items
    .map(
      (item, index) => `<li><strong>${index + 1}. ${escapeHtml(item.medication?.name ?? '')}</strong>${concentrationOf(item) ? ` · ${escapeHtml(concentrationOf(item) as string)}` : ''}
        <div>${escapeHtml(doseText(item))} · vía ${escapeHtml(item.route)}</div>${item.instructions ? `<div class="note">${escapeHtml(item.instructions)}</div>` : ''}</li>`,
    )
    .join('')
  const void_ = prescription.status === 'void' ? '<p class="void">RECETA ANULADA</p>' : ''
  const weight = prescription.weight_kg === null ? '' : `<div>Peso: ${prescription.weight_kg} kg (${fmtDate(prescription.weight_measured_at)})</div>`

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(prescription.code ?? 'Receta')}</title>
<style>@page{size:A5 portrait;margin:12mm}body{font-family:Arial,sans-serif;font-size:12px;color:#111}h1{font-size:16px;margin:0}
.head{display:flex;justify-content:space-between;border-bottom:2px solid #005e53;padding-bottom:6px;margin-bottom:10px}
ol{padding-left:16px}li{margin-bottom:10px}.note{color:#444;font-style:italic}.void{color:#b00020;font-weight:bold;font-size:18px}
.sign{margin-top:48px;border-top:1px solid #111;width:60%;padding-top:4px}</style></head><body>
<div class="head"><div><h1>${escapeHtml(clinicName ?? 'Receta médica veterinaria')}</h1><div>Receta ${escapeHtml(prescription.code ?? '')}${prescription.version > 1 ? ` · versión ${prescription.version}` : ''}</div></div>
<div>${fmtDate(prescription.issued_at)}</div></div>${void_}
<div><strong>Paciente:</strong> ${escapeHtml(patientName ?? '—')}</div>${weight}
<ol>${rows}</ol>${prescription.instructions ? `<p><strong>Indicaciones:</strong> ${escapeHtml(prescription.instructions)}</p>` : ''}
<div class="sign">${escapeHtml(prescription.prescriber?.name ?? '')}<br>Médico veterinario</div></body></html>`
}
