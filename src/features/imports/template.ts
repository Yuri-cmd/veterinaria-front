import type { ImportType } from './api'

/** La plantilla lleva solo la cabecera: una fila de ejemplo acabaría importada. BOM y `;` para que Excel la abra bien. */
export function templateCsv(type: ImportType): string {
  return `\uFEFF${type.columns.map((column) => column.key).join(';')}\r\n`
}

export function downloadTemplate(type: ImportType): void {
  const url = URL.createObjectURL(new Blob([templateCsv(type)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `plantilla-${type.label.toLowerCase().replace(/\s+/g, '-')}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
