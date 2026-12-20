import { useState } from 'react'
import { ApiError } from '../../../shared/api'
import { useSession } from '../../../shared/auth'
import { cn } from '../../../shared/lib/cn'
import { Alert, Button, Spinner } from '../../../shared/ui'
import { EMPTY_FILTERS, type AuditFilters as Filters } from '../api'
import { AuditFilters, type AuditTab } from '../components/AuditFilters'
import { ChangesTable, SecurityTable } from '../components/AuditTables'
import { useAuditActors, useAuditLogs, useSecurityEvents } from '../useAudit'

const TABS: readonly { value: AuditTab; label: string }[] = [
  { value: 'logs', label: 'Cambios' },
  { value: 'security', label: 'Seguridad' },
]

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudo cargar la bitácora. Inténtalo de nuevo.'
}

/** Consulta de la bitácora inmutable y de los eventos de seguridad de la organización activa (solo lectura). */
export function AuditPage() {
  const [tab, setTab] = useState<AuditTab>('logs')
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const timeZone = useSession().data?.organization?.timezone

  const users = useAuditActors().data ?? []
  const logs = useAuditLogs(filters, tab === 'logs')
  const security = useSecurityEvents(filters, tab === 'security')
  const active = tab === 'logs' ? logs : security
  const logRows = logs.data?.pages.flatMap((page) => page.data) ?? []
  const securityRows = security.data?.pages.flatMap((page) => page.data) ?? []
  const empty = (tab === 'logs' ? logRows : securityRows).length === 0

  const changeTab = (next: AuditTab) => {
    // Acción y tipo son listas distintas: no se arrastra el valor de una pestaña a la otra.
    setTab(next)
    setFilters((current) => ({ ...current, kind: '', severity: '' }))
  }

  return (
    <section className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-on-surface">Auditoría</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Registro inmutable de cambios y eventos de seguridad. Solo lectura; las horas se muestran en la zona de la organización.
        </p>
      </header>

      <div role="tablist" aria-label="Tipo de registro" className="flex gap-gutter-xs border-b border-outline-variant">
        {TABS.map((item) => (
          <button
            key={item.value}
            role="tab"
            id={`tab-${item.value}`}
            type="button"
            aria-selected={tab === item.value}
            aria-controls="audit-panel"
            onClick={() => changeTab(item.value)}
            className={cn(
              '-mb-px border-b-2 px-gutter-lg py-gutter-sm font-label text-label-lg focus-visible:outline-2 focus-visible:outline-primary',
              tab === item.value ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        id="audit-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className="flex flex-col gap-gutter-lg rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg"
      >
        <AuditFilters tab={tab} users={users} value={filters} onChange={setFilters} onClear={() => setFilters(EMPTY_FILTERS)} />

        {active.isPending ? <Spinner label="Cargando registros" /> : null}
        {active.isError ? <Alert tone="error">{errorMessage(active.error)}</Alert> : null}

        {active.isSuccess && empty ? (
          <p className="py-gutter-xl text-center font-body text-body-md text-on-surface-variant">No hay registros con esos filtros.</p>
        ) : null}
        {active.isSuccess && !empty && tab === 'logs' ? <ChangesTable rows={logRows} timeZone={timeZone} /> : null}
        {active.isSuccess && !empty && tab === 'security' ? <SecurityTable rows={securityRows} timeZone={timeZone} /> : null}

        {active.hasNextPage ? (
          <Button variant="secondary" className="self-center" disabled={active.isFetchingNextPage} onClick={() => void active.fetchNextPage()}>
            {active.isFetchingNextPage ? 'Cargando…' : 'Cargar más'}
          </Button>
        ) : null}
      </div>
    </section>
  )
}
