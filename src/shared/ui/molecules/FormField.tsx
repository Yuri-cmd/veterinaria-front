import { useId, type ReactElement, type ReactNode } from 'react'

export interface FormFieldProps {
  label: string
  error?: string
  hint?: string
  /** Recibe `id`, `aria-invalid` y `aria-describedby` y debe devolver el control (p. ej. Input). */
  children: (controlProps: {
    id: string
    'aria-invalid': boolean
    'aria-describedby'?: string
  }) => ReactElement
  /** Contenido a la derecha de la etiqueta (p. ej. "¿Olvidaste tu contraseña?"). No forma parte de la etiqueta. */
  labelAdornment?: ReactNode
}

/** Molécula: etiqueta + control + pista + error, con asociación accesible. */
export function FormField({ label, error, hint, children, labelAdornment }: FormFieldProps) {
  const id = useId()
  const messageId = `${id}-message`
  const describedBy = error || hint ? messageId : undefined

  return (
    <div className="flex w-full flex-col gap-gutter-xs">
      <div className="flex items-center justify-between gap-gutter-sm">
        <label htmlFor={id} className="font-label text-label-lg text-on-surface">
          {label}
        </label>
        {labelAdornment}
      </div>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy })}
      {error ? (
        <p id={messageId} className="font-label text-label-md text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="font-label text-label-md text-on-surface-variant">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
