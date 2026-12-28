import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { usePermissions } from '../../../shared/auth'
import { cn } from '../../../shared/lib/cn'
import { Badge, Button, Modal, Spinner } from '../../../shared/ui'
import { usePrivacyRequest, usePrivacyRequests, type PrivacyState } from '../api'
import { PrivacyRequestDetail } from '../components/PrivacyRequestDetail'
import { PrivacyRequestForm } from '../components/PrivacyRequestForm'
import { STATUS_TONE, deadline } from '../labels'

const FILTERS: readonly { value: PrivacyState; label: string }[] = [
  { value: 'open', label: 'Abiertas' },
  { value: 'closed', label: 'Cerradas' },
  { value: 'all', label: 'Todas' },
]

const day = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' })
const dayOf = (iso: string) => day.format(new Date(`${iso}T12:00:00`))

type Mode = { kind: 'none' } | { kind: 'create' } | { kind: 'detail'; id: string }

/** Solicitudes de datos personales (derechos ARCO): registrarlas, vigilar su plazo y dejar constancia de cómo se atendieron. */
export function PrivacyPage() {
  const canManage = usePermissions().can('privacy.request.manage')
  const [state, setState] = useState<PrivacyState>('open')
  const [page, setPage] = useState(1)
  // Desde la ficha del cliente (?cliente=ID) se ven solo sus solicitudes; desde una tarea (?solicitud=ID) se abre una.
  const [searchParams, setSearchParams] = useSearchParams()
  const clientId = searchParams.get('cliente')
  const linked = searchParams.get('solicitud')
  const [mode, setMode] = useState<Mode>(linked ? { kind: 'detail', id: linked } : { kind: 'none' })
  const list = usePrivacyRequests(clientId ? 'all' : state, clientId, page)
  const selected = usePrivacyRequest(mode.kind === 'detail' ? mode.id : null)
  const rows = list.data?.data ?? []
  const close = () => {
    setMode({ kind: 'none' })
    if (searchParams.has('solicitud')) {
      const next = new URLSearchParams(searchParams)
      next.delete('solicitud')
      setSearchParams(next, { replace: true })
    }
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Solicitudes de datos personales</h1>
          <p className="font-body text-body-md text-on-surface-variant">Cuando un cliente pide ver, corregir, eliminar u oponerse al uso de sus datos, aquí queda registrado y con su plazo.</p>
        </div>
        {canManage && <Button onClick={() => setMode({ kind: 'create' })}>Nueva solicitud</Button>}
      </header>

      {clientId ? (
        <div className="flex flex-wrap items-center gap-gutter-sm rounded bg-surface-container-low p-gutter-sm">
          <span className="font-body text-body-md text-on-surface">Mostrando solo las solicitudes de un cliente.</span>
          <Button variant="secondary" size="sm" onClick={() => setSearchParams({}, { replace: true })}>
            Ver todas
          </Button>
        </div>
      ) : (
        <div role="group" aria-label="Estado de las solicitudes" className="flex gap-gutter-xs">
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              aria-pressed={state === filter.value}
              onClick={() => {
                setState(filter.value)
                setPage(1)
              }}
              className={cn(
                'rounded-full px-gutter-md py-gutter-xs font-label text-label-md focus-visible:outline-2 focus-visible:outline-primary',
                state === filter.value ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container',
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
      )}

      {mode.kind === 'create' && (
        <Modal label="Nueva solicitud de datos personales" onClose={close}>
          <PrivacyRequestForm onDone={(id) => setMode({ kind: 'detail', id })} onCancel={close} />
        </Modal>
      )}
      {mode.kind === 'detail' && selected.data && (
        <Modal label={`Solicitud ${selected.data.code}`} onClose={close}>
          <PrivacyRequestDetail key={`${selected.data.id}-${selected.data.lock_version}`} request={selected.data} onClose={close} />
        </Modal>
      )}

      {list.isLoading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">{state === 'open' && !clientId ? 'No hay solicitudes abiertas.' : 'No hay solicitudes para mostrar.'}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
          <table className="w-full text-left font-body text-body-md">
            <caption className="sr-only">Solicitudes de datos personales</caption>
            <thead className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm">Solicitud</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Cliente</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Recibida</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Plazo</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Estado</th>
                <th scope="col" className="px-gutter-md py-gutter-sm"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {rows.map((request) => {
                const due = deadline(request)

                return (
                  <tr key={request.id}>
                    <td className="px-gutter-md py-gutter-sm">
                      <div className="flex flex-col">
                        <span className="font-mono text-mono-md">{request.code}</span>
                        <span className="font-label text-label-md text-on-surface-variant">{request.type_label.split(':')[0]}</span>
                      </div>
                    </td>
                    <td className="px-gutter-md py-gutter-sm">{request.client?.name ?? '—'}</td>
                    <td className="px-gutter-md py-gutter-sm">{dayOf(request.received_on)}</td>
                    <td className="px-gutter-md py-gutter-sm">{due ? <Badge tone={due.tone}>{due.text}</Badge> : <span className="text-on-surface-variant">—</span>}</td>
                    <td className="px-gutter-md py-gutter-sm">
                      <Badge tone={STATUS_TONE[request.status]}>{request.status_label}</Badge>
                    </td>
                    <td className="px-gutter-md py-gutter-xs text-right">
                      <Button variant="ghost" size="sm" aria-label={`Ver la solicitud ${request.code}`} onClick={() => setMode({ kind: 'detail', id: request.id })}>
                        Ver
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {(page > 1 || list.data?.links.next) && (
        <div className="flex items-center justify-between">
          <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Anterior
          </Button>
          <span className="font-label text-label-md text-on-surface-variant">Página {page}</span>
          <Button variant="secondary" size="sm" disabled={!list.data?.links.next} onClick={() => setPage(page + 1)}>
            Siguiente
          </Button>
        </div>
      )}
    </div>
  )
}
