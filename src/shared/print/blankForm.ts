import { escapeHtml } from './printHtml'

export interface BlankFormContext {
  organization: string
  branch: string | null
}

/** Renglones en blanco para escribir a mano. */
export const ruledLines = (count: number) => '<div class="rule"></div>'.repeat(count)

/** Campos cortos en una fila: «Etiqueta ______». */
export const fields = (labels: string[]) => `<div class="fields">${labels.map((label) => `<p><span>${escapeHtml(label)}</span></p>`).join('')}</div>`

export const block = (title: string, content: string) => `<section><h2>${escapeHtml(title)}</h2>${content}</section>`

/** Una tabla con casillas: una fila por ítem y una columna por opción. */
export function checkTable(rows: string[], options: string[], noteHeading: string): string {
  const head = options.map((option) => `<th class="box">${escapeHtml(option)}</th>`).join('')
  const body = rows.map((row) => `<tr><td>${escapeHtml(row)}</td>${options.map(() => '<td class="box">☐</td>').join('')}<td></td></tr>`).join('')

  return `<table><thead><tr><th>Ítem</th>${head}<th class="note">${escapeHtml(noteHeading)}</th></tr></thead><tbody>${body}</tbody></table>`
}

/**
 * Hoja en blanco para atender en papel cuando no hay sistema (contingencia, R3). No lleva ningún dato de pacientes, así
 * que puede imprimirse por adelantado y tenerse a mano.
 */
export function buildBlankForm(title: string, context: BlankFormContext, body: string): string {
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, sans-serif; font-size: 11px; color: #000; }
  header { display: flex; justify-content: space-between; border-bottom: 2px solid #000; padding-bottom: 4px; }
  h1 { margin: 0; font-size: 15px; }
  h2 { margin: 10px 0 2px; font-size: 12px; }
  header p, .note-foot { margin: 2px 0; }
  section { break-inside: avoid; }
  .fields { display: flex; flex-wrap: wrap; column-gap: 12px; }
  .fields p { display: flex; flex: 1 1 30%; align-items: flex-end; margin: 9px 0 0; white-space: nowrap; }
  .fields p::after { content: ''; flex: 1; margin-left: 4px; border-bottom: 1px solid #000; }
  .rule { height: 19px; border-bottom: 1px solid #999; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #999; padding: 2px 4px; text-align: left; }
  th.box, td.box { width: 62px; text-align: center; }
  th.note { width: 45%; }
  .note-foot { margin-top: 10px; border-top: 1px solid #000; padding-top: 4px; }
</style></head>
<body>
  <header>
    <div><h1>${escapeHtml(title)}</h1><p>${escapeHtml([context.organization, context.branch].filter(Boolean).join(' · '))}</p></div>
    <p>Hoja de contingencia</p>
  </header>
  ${body}
  ${fields(['Atendió', 'Firma y sello'])}
  <p class="note-foot">Al volver el sistema, pasa esta hoja indicando la fecha y hora real de la atención y el motivo del registro tardío. Guarda el original.</p>
</body></html>`
}
