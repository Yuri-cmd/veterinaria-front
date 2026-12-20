import { clsx, type ClassValue } from 'clsx'

/** Combina clases CSS condicionales. Uso: cn('base', isActive && 'activa'). */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs)
}
