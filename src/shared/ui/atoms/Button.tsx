import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'danger'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-container active:opacity-90',
  secondary: 'bg-secondary-container text-on-secondary-container hover:bg-secondary-container/70 active:opacity-90',
  danger: 'bg-error text-on-error hover:bg-error/90 active:opacity-90',
}

/** Átomo: botón sin lógica de negocio. */
export function Button({ variant = 'primary', className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex min-h-[44px] items-center justify-center gap-gutter-sm rounded-base px-gutter-lg py-gutter-sm',
        'font-label text-label-lg transition-colors duration-120 ease-out',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        'disabled:cursor-not-allowed disabled:opacity-50',
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  )
}
