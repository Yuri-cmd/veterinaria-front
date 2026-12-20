import { Button, FormField, Input, Select } from '../../../shared/ui'
import { ACTION_LABELS, EVENT_LABELS, SEVERITY_LABELS } from '../model/labels'
import type { AuditActor, AuditFilters as Filters } from '../api'

export type AuditTab = 'logs' | 'security'

export interface AuditFiltersProps {
  tab: AuditTab
  users: readonly AuditActor[]
  value: Filters
  onChange: (next: Filters) => void
  onClear: () => void
}

/** Filtros de la bitácora: rango de fechas y acción (cambios) o tipo y severidad (seguridad). */
export function AuditFilters({ tab, users, value, onChange, onClear }: AuditFiltersProps) {
  const kinds = tab === 'logs' ? ACTION_LABELS : EVENT_LABELS
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch })
  const userOptions = [{ value: '', label: 'Todos' }, ...users.map((user) => ({ value: user.id, label: user.name }))]
  const kindOptions = [{ value: '', label: 'Todos' }, ...Object.entries(kinds).map(([key, label]) => ({ value: key, label }))]
  const severityOptions = [{ value: '', label: 'Todas' }, ...Object.entries(SEVERITY_LABELS).map(([key, label]) => ({ value: key, label }))]

  return (
    <form
      aria-label="Filtros de auditoría"
      onSubmit={(event) => event.preventDefault()}
      className="grid grid-cols-1 items-end gap-gutter-md sm:grid-cols-2 xl:grid-cols-6"
    >
      <FormField label="Desde">
        {(control) => <Input type="date" max={value.to || undefined} value={value.from} onChange={(e) => set({ from: e.target.value })} {...control} />}
      </FormField>
      <FormField label="Hasta">
        {(control) => <Input type="date" min={value.from || undefined} value={value.to} onChange={(e) => set({ to: e.target.value })} {...control} />}
      </FormField>
      <FormField label="Usuario">
        {(control) => (
          <Select {...control} value={value.userId} onChange={(userId) => set({ userId })} options={userOptions} />
        )}
      </FormField>
      <FormField label={tab === 'logs' ? 'Acción' : 'Tipo de evento'}>
        {(control) => (
          <Select {...control} value={value.kind} onChange={(kind) => set({ kind })} options={kindOptions} />
        )}
      </FormField>
      {tab === 'security' ? (
        <FormField label="Severidad">
          {(control) => (
            <Select {...control} value={value.severity} onChange={(severity) => set({ severity })} options={severityOptions} />
          )}
        </FormField>
      ) : null}
      <Button variant="secondary" onClick={onClear}>
        Limpiar filtros
      </Button>
    </form>
  )
}
