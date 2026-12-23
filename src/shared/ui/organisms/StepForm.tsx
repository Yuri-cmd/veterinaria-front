import { useState, type FormEvent, type ReactNode } from 'react'
import { Alert } from '../molecules/Alert'
import { Button } from '../atoms/Button'
import { Steps } from '../molecules/Steps'

export interface FormStep {
  label: string
  /** Si el paso está completo; mientras no lo esté, no se puede avanzar. */
  valid: boolean
  content: ReactNode
  /** Campos del servidor (422) que pertenecen a este paso: si falla uno, se vuelve a este paso. */
  errorFields?: readonly string[]
}

export interface StepFormProps {
  title: string
  steps: readonly FormStep[]
  submitLabel: string
  pending: boolean
  /** Mensaje general de error del servidor. */
  message?: string | null
  /** Errores del servidor por campo, para volver al primer paso que tenga uno. */
  errors?: Record<string, string>
  /** Resumen que se muestra en el último paso, antes de confirmar. */
  summary?: ReactNode
  onSubmit: () => void
  onCancel: () => void
}

/** Organismo: formulario en pasos (uno a la vez) para altas largas. Enter avanza; solo el último paso envía. */
export function StepForm({ title, steps, submitLabel, pending, message, errors = {}, summary, onSubmit, onCancel }: StepFormProps) {
  const [current, setCurrent] = useState(0)
  const [seenErrors, setSeenErrors] = useState('')
  const last = steps.length - 1
  const step = steps[current]

  // Si el servidor rechaza un dato de un paso anterior, se vuelve a ese paso (patrón de «ajustar estado al renderizar»).
  const errorsKey = Object.keys(errors).sort().join('|')
  if (errorsKey !== seenErrors) {
    setSeenErrors(errorsKey)
    const failing = steps.findIndex((entry) => entry.errorFields?.some((field) => field in errors))
    if (failing >= 0 && failing !== current) setCurrent(failing)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!step?.valid || pending) return
    if (current < last) setCurrent(current + 1)
    else if (steps.every((entry) => entry.valid)) onSubmit()
  }

  return (
    <form onSubmit={submit} aria-label={title} className="flex flex-col gap-gutter-lg rounded-lg border border-primary bg-surface-container-lowest p-gutter-md">
      <div className="flex flex-col gap-gutter-md">
        <h3 className="font-title text-title-md text-on-surface">{title}</h3>
        <Steps labels={steps.map((entry) => entry.label)} current={current} />
      </div>

      {message && <Alert tone="error">{message}</Alert>}
      <div className="flex flex-col gap-gutter-md">{step?.content}</div>
      {current === last && summary}

      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <div className="flex flex-wrap gap-gutter-sm">
          {current > 0 && (
            <Button variant="secondary" onClick={() => setCurrent(current - 1)}>
              Atrás
            </Button>
          )}
          <Button type="submit" disabled={!step?.valid || pending}>
            {current < last ? 'Siguiente' : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  )
}
