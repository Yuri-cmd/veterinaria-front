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
  labelAdornment?: ReactNode
}

/** Molécula: etiqueta + control + pista + error, con asociación accesible. */
export function FormField({ label, error, hint, children, labelAdornment }: FormFieldProps) {
  const id = useId()
  const messageId = `${id}-message`
  const describedBy = error || hint ? messageId : undefined

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium text-on-surface">
        {label}
        {labelAdornment}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy })}
      {error ? (
        <p id={messageId} className="text-sm text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="text-sm text-on-surface-variant">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
