import QRCode from 'qrcode'
import { escapeHtml, printHtml } from '../../shared/print'

export interface LabelContext {
  organization: string
  branch: string | null
  /** Dirección base de la aplicación; el QR apunta a la ficha dentro de ella. */
  origin: string
}

export interface LabelPatient {
  id: string
  code: string
  name: string
  /** Texto ya legible, por ejemplo «Canino · Labrador». */
  description: string
}

/** Lo que codifica el QR: solo el enlace a la ficha. Quien lo escanea debe iniciar sesión, así que no expone datos. */
export const labelLink = (patientId: string, origin: string): string => `${origin}/pacientes?ficha=${encodeURIComponent(patientId)}`

/**
 * Etiqueta de 60 × 40 mm para la carpeta, el collar o la jaula (R19). Lleva clínica, nombre, código y QR: nunca el titular
 * ni datos clínicos, porque se pega en lugares visibles.
 */
export function buildLabelHtml(patient: LabelPatient, context: LabelContext, qrSvg: string): string {
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Etiqueta ${escapeHtml(patient.code)}</title>
<style>
  @page { size: 60mm 40mm; margin: 0; }
  * { box-sizing: border-box; }
  body { width: 60mm; height: 40mm; margin: 0; padding: 2.5mm; display: flex; gap: 2.5mm; align-items: center; font-family: Arial, sans-serif; color: #000; }
  .qr { width: 30mm; height: 30mm; flex: none; }
  .qr svg { width: 100%; height: 100%; display: block; }
  .info { display: flex; flex-direction: column; gap: 1mm; min-width: 0; }
  .clinic { font-size: 7pt; text-transform: uppercase; letter-spacing: .3px; }
  .name { font-size: 13pt; font-weight: bold; line-height: 1.1; overflow-wrap: anywhere; }
  .code { font-family: 'Courier New', monospace; font-size: 9pt; font-weight: bold; }
  .desc { font-size: 7.5pt; }
</style></head>
<body>
  <div class="qr">${qrSvg}</div>
  <div class="info">
    <span class="clinic">${escapeHtml(context.organization)}${context.branch ? ` · ${escapeHtml(context.branch)}` : ''}</span>
    <span class="name">${escapeHtml(patient.name)}</span>
    <span class="code">${escapeHtml(patient.code)}</span>
    <span class="desc">${escapeHtml(patient.description)}</span>
  </div>
</body></html>`
}

export async function printLabel(patient: LabelPatient, context: LabelContext): Promise<void> {
  const svg = await QRCode.toString(labelLink(patient.id, context.origin), { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })
  printHtml(buildLabelHtml(patient, context, svg))
}
