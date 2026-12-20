const IGNORED_PREFIXES = new Set(['dr.', 'dra.', 'sr.', 'sra.', 'srta.', 'mvz.'])

/** Iniciales de las dos primeras palabras del nombre, sin tratamientos como "Dra.". */
export function initialsOf(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => word !== '' && !IGNORED_PREFIXES.has(word.toLowerCase()))

  return words
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join('')
}