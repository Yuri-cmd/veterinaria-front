import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

/**
 * - `primary`: la acción principal de la pantalla (una por zona).
 * - `secondary`: acción alternativa, con borde (Cancelar, Anterior…).
 * - `ghost`: acción discreta dentro de filas y tarjetas (Editar, Ver…): solo texto, sin relleno.
 * - `danger`: confirmación destructiva (relleno rojo); `danger-ghost` es su versión discreta para filas.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost'
export type ButtonSize = 'md' | 'sm'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-container active:opacity-90',
  secondary: 'border border-outline-variant bg-surface-container-lowest text-primary hover:bg-surface-container-low active:opacity-90',
  ghost: 'text-primary hover:bg-secondary-container/60 active:opacity-90',
  danger: 'bg-error text-on-error hover:bg-error/90 active:opacity-90',
  'danger-ghost': 'text-error hover:bg-error-container/60 active:opacity-90',
}

const sizeClasses: Record<ButtonSize, string> = {
  md: 'min-h-[44px] px-gutter-lg py-gutter-sm',
  sm: 'min-h-[36px] px-gutter-md py-gutter-xs',
}

/** Átomo: botón sin lógica de negocio. */
export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-gutter-sm rounded-base',
        'font-label text-label-lg transition-colors duration-120 ease-out',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        'disabled:cursor-not-allowed disabled:opacity-50',
        sizeClasses[size],
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  )
}
