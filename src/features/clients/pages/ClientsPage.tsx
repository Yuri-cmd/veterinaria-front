import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { usePermissions } from '../../../shared/auth'
import { useCatalog, useUbigeoDepartments } from '../../../shared/catalogs'
import { useClientLookup } from '../../../shared/clients'
import { MergeDialog, type MergeCandidate } from '../../../shared/merge'
import { Badge, Button, IconInput, Modal, Spinner } from '../../../shared/ui'
import { cn } from '../../../shared/lib/cn'
import { useClient, useClientMutations, useClients, type ClientStatus } from '../api'
import { ClientDetail } from '../components/ClientDetail'
import { ClientForm } from '../components/ClientForm'
import { KIND_LABEL, documentText } from '../labels'

const FILTERS: readonly { value: ClientStatus | 'all'; label: string }[] = [
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'all', label: 'Todos' },
]

type Mode = { kind: 'none' } | { kind: 'create' } | { kind: 'detail'; id: string } | { kind: 'edit'; id: string } | { kind: 'merge'; id: string }

/** Candidatos para fusionar: clientes activos que coinciden con lo escrito, en la forma que pide el diálogo de fusión. */
function useClientCandidates(text: string): { data?: MergeCandidate[]; isFetching: boolean } {
  const lookup = useClientLookup(text)
  return {
    data: lookup.data?.map((option) => ({ id: option.id, title: option.full_name, subtitle: documentText(option.document_type, option.document_number) })),
    isFetching: lookup.isFetching,
  }
}

/** Clientes: búsqueda unificada (nombre, documento, teléfono o correo), alta en pasos, ficha y edición. */
export function ClientsPage() {
  const canCreate = usePermissions().can('clients.client.create')
  const [text, setText] = useState('')
  const [debounced, setDebounced] = useState('')
  const [status, setStatus] = useState<ClientStatus | 'all'>('active')
  const [page, setPage] = useState(1)
  // Si se llega desde el buscador global (?ficha=ID), la ficha se abre directamente.
  const [searchParams, setSearchParams] = useSearchParams()
  const linked = searchParams.get('ficha')
  const [mode, setMode] = useState<Mode>(linked ? { kind: 'detail', id: linked } : { kind: 'none' })
  const [seenLink, setSeenLink] = useState(linked)
  if (linked !== seenLink) {
    setSeenLink(linked)
    if (linked) setMode({ kind: 'detail', id: linked })
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(text)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [text])

  const list = useClients(debounced, status, page)
  const selectedId = mode.kind === 'detail' || mode.kind === 'edit' || mode.kind === 'merge' ? mode.id : null
  const selected = useClient(selectedId)
  const documentTypes = useCatalog('document_type').data ?? []
  const departments = useUbigeoDepartments().data ?? []
  const mutations = useClientMutations()
  const close = () => {
    setMode({ kind: 'none' })
    if (searchParams.has('ficha')) setSearchParams({}, { replace: true })
  }
  const rows = list.data?.data ?? []

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Clientes</h1>
          <p className="font-body text-body-md text-on-surface-variant">Busca por nombre, documento, teléfono o correo.</p>
        </div>
        {canCreate && mode.kind !== 'create' && (
          <Button
            onClick={() => {
              mutations.create.reset()
              setMode({ kind: 'create' })
            }}
          >
            Nuevo cliente
          </Button>
        )}
      </header>

      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="w-full max-w-md">
          <IconInput icon="search" type="search" aria-label="Buscar cliente" placeholder="Ej.: José Pérez, 45678912, 987654321" value={text} onChange={(event) => setText(event.target.value)} />
        </div>
        <div role="group" aria-label="Estado del cliente" className="flex gap-gutter-xs">
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              aria-pressed={status === filter.value}
              onClick={() => {
                setStatus(filter.value)
                setPage(1)
              }}
              className={cn(
                'rounded-full px-gutter-md py-gutter-xs font-label text-label-md focus-visible:outline-2 focus-visible:outline-primary',
                status === filter.value ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container',
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {mode.kind === 'create' && (
        <Modal label="Nuevo cliente" onClose={close}>
          <ClientForm
            documentTypes={documentTypes}
            departments={departments}
            pending={mutations.create.isPending}
            error={mutations.create.error}
            onCancel={close}
            onSubmit={(input, acknowledgeDuplicates) =>
              mutations.create.mutate({ input, acknowledgeDuplicates }, { onSuccess: (created) => setMode({ kind: 'detail', id: created.id }) })
            }
          />
        </Modal>
      )}
      {mode.kind === 'edit' && selected.data && (
        <Modal label={`Editar a ${selected.data.full_name}`} onClose={() => setMode({ kind: 'detail', id: selected.data.id })}>
          <ClientForm
            key={`${selected.data.id}-${selected.data.lock_version}`}
            client={selected.data}
            documentTypes={documentTypes}
            departments={departments}
            pending={mutations.update.isPending}
            error={mutations.update.error}
            onCancel={() => setMode({ kind: 'detail', id: selected.data.id })}
            onSubmit={(input) =>
              mutations.update.mutate({ id: selected.data.id, input, lockVersion: selected.data.lock_version }, { onSuccess: () => setMode({ kind: 'detail', id: selected.data.id }) })
            }
          />
        </Modal>
      )}
      {mode.kind === 'merge' && selected.data && (
        <Modal label="Fusionar clientes" onClose={() => setMode({ kind: 'detail', id: selected.data.id })}>
          <MergeDialog
            entity="client"
            current={{ id: selected.data.id, title: selected.data.full_name, subtitle: documentText(selected.data.document_type, selected.data.document_number) }}
            useSearch={useClientCandidates}
            onClose={() => setMode({ kind: 'detail', id: selected.data.id })}
          />
        </Modal>
      )}
      {mode.kind === 'detail' && selected.data && (
        <Modal label={`Ficha de ${selected.data.full_name}`} onClose={close}>
          <ClientDetail
            key={`${selected.data.id}-${selected.data.lock_version}`}
            client={selected.data}
            onClose={close}
            onMerge={() => setMode({ kind: 'merge', id: selected.data.id })}
            onEdit={() => {
              mutations.update.reset()
              setMode({ kind: 'edit', id: selected.data.id })
            }}
          />
        </Modal>
      )}

      {list.isLoading ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">{debounced.trim() === '' ? 'Aún no hay clientes registrados.' : 'No se encontró ningún cliente con esa búsqueda.'}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
          <table className="w-full text-left font-body text-body-md">
            <caption className="sr-only">Clientes de la clínica</caption>
            <thead className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm">Cliente</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Documento</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Contacto</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Estado</th>
                <th scope="col" className="px-gutter-md py-gutter-sm"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {rows.map((client) => (
                <tr key={client.id}>
                  <td className="px-gutter-md py-gutter-sm">
                    <div className="flex flex-col">
                      <span>{client.full_name}</span>
                      <span className="font-label text-label-md text-on-surface-variant">{KIND_LABEL[client.kind]}</span>
                    </div>
                  </td>
                  <td className="px-gutter-md py-gutter-sm font-mono text-mono-md">{documentText(client.document_type, client.document_number)}</td>
                  <td className="px-gutter-md py-gutter-sm">
                    <div className="flex flex-col">
                      <span>{client.primary_phone ?? '—'}</span>
                      {client.primary_email && <span className="font-label text-label-md text-on-surface-variant">{client.primary_email}</span>}
                    </div>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">
                    <Badge tone={client.status === 'active' ? 'success' : 'neutral'}>{client.status === 'merged' ? 'Fusionado' : client.status === 'active' ? 'Activo' : 'Inactivo'}</Badge>
                  </td>
                  <td className="px-gutter-md py-gutter-xs text-right">
                    <Button variant="ghost" size="sm" aria-label={`Ver ficha de ${client.full_name}`} onClick={() => setMode({ kind: 'detail', id: client.id })}>
                      Ver ficha
                    </Button>
                  </td>
                </tr>
              ))}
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
