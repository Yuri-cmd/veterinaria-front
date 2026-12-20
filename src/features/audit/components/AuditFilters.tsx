import { Button, FormField, Input } from '../../../shared/ui'
import { ACTION_LABELS, EVENT_LABELS, SEVERITY_LABELS } from '../model/labels'
import type { AuditActor, AuditFilters as Filters } from '../api'

export type AuditTab = 'logs' | 'security'

const selectClasses =
  'min-h-[44px] w-full rounded-base border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none'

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
          <select value={value.userId} onChange={(e) => set({ userId: e.target.value })} className={selectClasses} {...control}>
            <option value="">Todos</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        )}
      </FormField>
      <FormField label={tab === 'logs' ? 'Acción' : 'Tipo de evento'}>
        {(control) => (
          <select value={value.kind} onChange={(e) => set({ kind: e.target.value })} className={selectClasses} {...control}>
            <option value="">Todos</option>
            {Object.entries(kinds).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        )}
      </FormField>
      {tab === 'security' ? (
        <FormField label="Severidad">
          {(control) => (
            <select value={value.severity} onChange={(e) => set({ severity: e.target.value })} className={selectClasses} {...control}>
              <option value="">Todas</option>
              {Object.entries(SEVERITY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </FormField>
      ) : null}
      <Button variant="secondary" onClick={onClear}>
        Limpiar filtros
      </Button>
    </form>
  )
}
