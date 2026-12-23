/**
 * Los códigos internos (de áreas, recursos y elementos de catálogo) se generan a partir del nombre:
 * quien administra la clínica no tiene por qué conocerlos ni escribirlos.
 */
function slug(name: string, separator: string, max: number): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, separator)
    .replace(new RegExp(`^${separator}+|${separator}+$`, 'g'), '')
    .slice(0, max)
    .replace(new RegExp(`${separator}+$`), '')
}

/** Código de área o recurso: mayúsculas, números y guion (máx. 20). «Consultorio 1» → «CONSULTORIO-1». */
export function facilityCode(name: string): string {
  return slug(name, '-', 20).toUpperCase()
}

/** Código de un elemento de catálogo: minúsculas, números y guion bajo. «Gato persa» → «gato_persa». */
export function catalogCode(name: string): string {
  return slug(name, '_', 40)
}
