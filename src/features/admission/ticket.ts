import type { Admission } from './api'

export interface TicketContext {
  organization: string
  ruc: string | null
  branch: string | null
}

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/**
 * Documento del ticket de admisión para impresora térmica de 80 mm (R19). Solo lleva lo que el tutor puede ver en recepción:
 * ni prioridad de triaje ni datos clínicos.
 */
export function buildTicketHtml(admission: Admission, context: TicketContext): string {
  const line = (label: string, value: string | null) => (value ? `<p class="row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></p>` : '')
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Ticket ${escapeHtml(admission.code)}</title>
<style>
  @page { size: 80mm auto; margin: 0; }
  * { box-sizing: border-box; }
  body { width: 72mm; margin: 0 auto; padding: 4mm 0; font-family: 'Courier New', monospace; font-size: 12px; color: #000; }
  h1 { margin: 0; font-size: 14px; text-align: center; }
  .center { text-align: center; margin: 2px 0; }
  .code { margin: 8px 0; text-align: center; font-size: 26px; font-weight: bold; letter-spacing: 1px; }
  .row { display: flex; justify-content: space-between; gap: 8px; margin: 3px 0; }
  .row strong { text-align: right; }
  hr { border: 0; border-top: 1px dashed #000; margin: 8px 0; }
  .foot { margin-top: 8px; text-align: center; font-size: 11px; }
</style></head>
<body>
  <h1>${escapeHtml(context.organization)}</h1>
  ${context.ruc ? `<p class="center">RUC ${escapeHtml(context.ruc)}</p>` : ''}
  ${context.branch ? `<p class="center">${escapeHtml(context.branch)}</p>` : ''}
  <hr>
  <p class="center">Ticket de admisión</p>
  <p class="code">${escapeHtml(admission.code)}</p>
  <hr>
  ${line('Paciente', admission.patient.name)}
  ${line('Tutor', admission.client.name)}
  ${line('Llegada', admission.arrived_time)}
  ${line('Motivo', admission.visit_reason)}
  ${line('Cita', admission.appointment?.code ?? null)}
  <hr>
  <p class="foot">Espera a ser llamado por su nombre o código.<br>Gracias por su paciencia.</p>
</body></html>`
}

/** Imprime en un iframe oculto, así no depende de ventanas emergentes ni toca la pantalla de la aplicación. */
export function printTicket(admission: Admission, context: TicketContext): void {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'
  frame.srcdoc = buildTicketHtml(admission, context)
  frame.onload = () => {
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
    window.setTimeout(() => frame.remove(), 1000)
  }
  document.body.appendChild(frame)
}
