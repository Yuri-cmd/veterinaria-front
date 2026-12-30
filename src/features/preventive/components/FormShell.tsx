import type { ReactNode } from 'react'
import { Alert, Button } from '../../../shared/ui'

interface FormShellProps {
  title: string
  submitLabel: string
  busy: boolean
  disabled?: boolean
  error: string | null
  onCancel: () => void
  onSubmit: () => void
  children: ReactNode
}

export function FormShell({ title, submitLabel, busy, disabled, error, onCancel, onSubmit, children }: FormShellProps) {
  return (
    <form
      className="flex w-full max-w-2xl flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <h2 className="font-title text-title-lg text-on-surface">{title}</h2>
      {children}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex justify-end gap-gutter-sm">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={busy || disabled}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
