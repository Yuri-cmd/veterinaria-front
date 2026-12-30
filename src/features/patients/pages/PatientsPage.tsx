import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { usePermissions } from '../../../shared/auth'
import { useCatalog } from '../../../shared/catalogs'
import { MergeDialog, type MergeCandidate } from '../../../shared/merge'
import { AlertLevelBadge, usePatientLookup } from '../../../shared/patients'
import { Badge, Button, IconInput, Modal, Spinner } from '../../../shared/ui'
import { cn } from '../../../shared/lib/cn'
import { usePatient, usePatientMutations, usePatients, type PatientStatus } from '../api'
import { PatientDetail } from '../components/PatientDetail'
import { PatientForm } from '../components/PatientForm'
import { STATUS_LABEL, nameOf } from '../labels'

const FILTERS: readonly { value: PatientStatus | 'all'; label: string }[] = [
  { value: 'active', label: 'Activos' },
  { value: 'deceased', label: 'Fallecidos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'all', label: 'Todos' },
]

type Mode = { kind: 'none' } | { kind: 'create' } | { kind: 'detail'; id: string } | { kind: 'edit'; id: string } | { kind: 'merge'; id: string }

/** Candidatos para fusionar: pacientes activos que coinciden con lo escrito, en la forma que pide el diálogo de fusión. */
function usePatientCandidates(text: string): { data?: MergeCandidate[]; isFetching: boolean } {
  const lookup = usePatientLookup(text)
  return {
    data: lookup.data?.map((option) => ({ id: option.id, title: option.name, subtitle: `${option.code} · Tutor: ${option.primary_owner?.full_name ?? 'sin titular'}` })),
    isFetching: lookup.isFetching,
  }
}

/** Pacientes: búsqueda (nombre, código, microchip o titular), alta en pasos, ficha, peso y fallecimiento. */
export function PatientsPage() {
  const canCreate = usePermissions().can('patients.patient.create')
  const [text, setText] = useState('')
  const [debounced, setDebounced] = useState('')
  const [status, setStatus] = useState<PatientStatus | 'all'>('active')
  const [page, setPage] = useState(1)
  // Si se llega desde el buscador global (?ficha=ID), la ficha se abre directamente.
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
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

  const list = usePatients(debounced, status, page)
  const selectedId = mode.kind === 'detail' || mode.kind === 'edit' || mode.kind === 'merge' ? mode.id : null
  const selected = usePatient(selectedId)
  const species = useCatalog('species').data ?? []
  const mutations = usePatientMutations()
  const close = () => {
    setMode({ kind: 'none' })
    if (searchParams.has('ficha')) setSearchParams({}, { replace: true })
  }
  const rows = list.data?.data ?? []

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">Pacientes</h1>
          <p className="font-body text-body-md text-on-surface-variant">Busca por nombre, código, microchip o nombre del titular.</p>
        </div>
        {canCreate && mode.kind !== 'create' && (
          <Button
            onClick={() => {
              mutations.create.reset()
              setMode({ kind: 'create' })
            }}
          >
            Nuevo paciente
          </Button>
        )}
      </header>

      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="w-full max-w-md">
          <IconInput icon="search" type="search" aria-label="Buscar paciente" placeholder="Ej.: Max, PAC-000012, José Pérez" value={text} onChange={(event) => setText(event.target.value)} />
        </div>
        <div role="group" aria-label="Estado del paciente" className="flex gap-gutter-xs">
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
        <Modal label="Nuevo paciente" onClose={close}>
          <PatientForm
            pending={mutations.create.isPending}
            error={mutations.create.error}
            onCancel={close}
            onSubmit={(input) => mutations.create.mutate(input, { onSuccess: (created) => setMode({ kind: 'detail', id: created.id }) })}
          />
        </Modal>
      )}
      {mode.kind === 'edit' && selected.data && (
        <Modal label={`Editar a ${selected.data.name}`} onClose={() => setMode({ kind: 'detail', id: selected.data.id })}>
          <PatientForm
            key={`${selected.data.id}-${selected.data.lock_version}`}
            patient={selected.data}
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
        <Modal label="Fusionar pacientes" onClose={() => setMode({ kind: 'detail', id: selected.data.id })}>
          <MergeDialog
            entity="patient"
            current={{ id: selected.data.id, title: selected.data.name, subtitle: selected.data.code }}
            defaultKeep={selected.data.is_provisional ? 'other' : 'current'}
            useSearch={usePatientCandidates}
            onClose={() => setMode({ kind: 'detail', id: selected.data.id })}
          />
        </Modal>
      )}
      {mode.kind === 'detail' && selected.data && (
        <Modal label={`Ficha de ${selected.data.name}`} onClose={close}>
          <PatientDetail
            key={`${selected.data.id}-${selected.data.lock_version}`}
            patient={selected.data}
            onClose={close}
            onMerge={() => setMode({ kind: 'merge', id: selected.data.id })}
            onConsult={() => void navigate(`/historias?paciente=${selected.data.id}`)}
            onDocuments={() => void navigate(`/documentos?paciente=${selected.data.id}`)}
            onHistory={() => void navigate(`/historias?historia=${selected.data.id}`)}
            onVaccines={() => void navigate(`/preventiva?paciente=${selected.data.id}`)}
            onFollowUp={() => void navigate(`/seguimientos?paciente=${selected.data.id}`)}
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
        <p className="font-body text-body-md text-on-surface-variant">{debounced.trim() === '' ? 'Aún no hay pacientes en esta lista.' : 'No se encontró ningún paciente con esa búsqueda.'}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-outline-variant bg-surface-container-lowest">
          <table className="w-full text-left font-body text-body-md">
            <caption className="sr-only">Pacientes de la clínica</caption>
            <thead className="border-b border-outline-variant font-label text-label-md text-on-surface-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm">Paciente</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Titular</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Edad</th>
                <th scope="col" className="px-gutter-md py-gutter-sm">Estado</th>
                <th scope="col" className="px-gutter-md py-gutter-sm"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {rows.map((patient) => (
                <tr key={patient.id}>
                  <td className="px-gutter-md py-gutter-sm">
                    <div className="flex flex-col">
                      <span className="flex flex-wrap items-center gap-gutter-xs">
                        {patient.name}
                        <AlertLevelBadge level={patient.alert_level} />
                      </span>
                      <span className="font-label text-label-md text-on-surface-variant">{patient.code} · {nameOf(species, patient.species)}</span>
                    </div>
                  </td>
                  <td className="px-gutter-md py-gutter-sm">{patient.primary_owner?.full_name ?? '—'}</td>
                  <td className="px-gutter-md py-gutter-sm">{patient.age ?? '—'}</td>
                  <td className="px-gutter-md py-gutter-sm">
                    <Badge tone={patient.status === 'active' ? 'success' : patient.status === 'deceased' ? 'danger' : 'neutral'}>{STATUS_LABEL[patient.status]}</Badge>
                  </td>
                  <td className="px-gutter-md py-gutter-xs text-right">
                    <Button variant="ghost" size="sm" aria-label={`Ver ficha de ${patient.name}`} onClick={() => setMode({ kind: 'detail', id: patient.id })}>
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
