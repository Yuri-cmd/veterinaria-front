import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../../shared/api'

export type PatientStatus = 'active' | 'inactive' | 'deceased'
export type BirthPrecision = 'day' | 'month' | 'year' | 'unknown'
export type DeathType = 'natural' | 'euthanasia' | 'accident' | 'unknown'
export type Relationship = 'owner' | 'family' | 'caretaker' | 'breeder' | 'other'

export interface PatientSummary {
  id: string
  code: string
  name: string
  species: string
  breed: string | null
  sex: string | null
  age: string | null
  status: PatientStatus
  microchip: string | null
  primary_owner: { id: string; full_name: string } | null
}

export interface OwnerInput {
  client_id: string
  is_primary?: boolean
  relationship?: Relationship
  can_pick_up?: boolean
  can_receive_info?: boolean
  can_receive_results?: boolean
  can_authorize_procedures?: boolean
}

export interface Patient extends Omit<PatientSummary, 'primary_owner'> {
  reproductive_status: string | null
  birth_date: string | null
  birth_precision: BirthPrecision
  birth_estimated: boolean
  color: string | null
  tattoo: string | null
  notes: string | null
  death: { deceased_at: string; type: DeathType; cause: string | null; place: string | null } | null
  owners: (Required<OwnerInput> & { full_name: string | null })[]
  weights: { id: string; weight_kg: string; measured_at: string; note: string | null }[]
  lock_version: number
}

export interface PatientInput {
  name: string
  species: string
  breed: string | null
  sex: string | null
  reproductive_status: string | null
  birth_date: string | null
  birth_precision: BirthPrecision
  birth_estimated: boolean
  color: string | null
  microchip: string | null
  tattoo: string | null
  notes: string | null
  owners: OwnerInput[]
  status?: 'active' | 'inactive'
}

interface Page<T> {
  data: T[]
  links: { next: string | null; prev: string | null }
}

const patientsKey = ['patients'] as const

export function usePatients(text: string, status: PatientStatus | 'all', page: number) {
  const query = new URLSearchParams({ status, page: String(page) })
  if (text.trim() !== '') query.set('q', text.trim())

  return useQuery({
    queryKey: [...patientsKey, 'list', text.trim(), status, page],
    queryFn: ({ signal }) => apiFetch<Page<PatientSummary>>(`/patients?${query.toString()}`, { signal }),
    placeholderData: keepPreviousData,
  })
}

export function usePatient(id: string | null) {
  return useQuery({
    queryKey: [...patientsKey, 'detail', id],
    queryFn: async ({ signal }) => (await apiFetch<{ data: Patient }>(`/patients/${id}`, { signal })).data,
    enabled: id !== null,
  })
}

export function usePatientMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: patientsKey })
  const post = async <T,>(path: string, body: T) => (await apiFetch<{ data: Patient }>(path, { method: 'POST', body })).data

  return {
    create: useMutation({ mutationFn: (input: PatientInput) => post('/patients', input), onSettled: refresh }),
    update: useMutation({
      mutationFn: async ({ id, input, lockVersion }: { id: string; input: Partial<PatientInput>; lockVersion: number }) =>
        (await apiFetch<{ data: Patient }>(`/patients/${id}`, { method: 'PUT', body: { ...input, lock_version: lockVersion } })).data,
      onSettled: refresh,
    }),
    addWeight: useMutation({
      mutationFn: ({ id, weightKg, note }: { id: string; weightKg: number; note: string | null }) => post(`/patients/${id}/weights`, { weight_kg: weightKg, note }),
      onSettled: refresh,
    }),
    registerDeath: useMutation({
      mutationFn: ({ id, lockVersion, ...data }: { id: string; lockVersion: number; deceased_at: string; death_type: DeathType; death_cause: string | null; death_place: string | null }) =>
        post(`/patients/${id}/death`, { ...data, lock_version: lockVersion }),
      onSettled: refresh,
    }),
    reverseDeath: useMutation({
      mutationFn: ({ id, lockVersion, reason }: { id: string; lockVersion: number; reason: string }) => post(`/patients/${id}/reverse-death`, { reason, lock_version: lockVersion }),
      onSettled: refresh,
    }),
  }
}

/** Errores de validación (422) por campo; vacío para cualquier otro error. */
export function patientFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || error.status !== 422) return {}
  return Object.fromEntries(Object.entries(error.errors).map(([field, messages]) => [field, messages[0] ?? '']))
}

/** Mensaje general: el de conflicto de versión, el del servidor o uno genérico. Los 422 se muestran bajo cada campo. */
export function patientMessage(error: unknown): string | null {
  if (!error) return null
  if (!(error instanceof ApiError)) return 'No se pudo guardar. Inténtalo de nuevo.'
  if (error.status === 422 && error.code !== 'invalid_death_date' && error.code !== 'invalid_weight_date') return null
  if (error.status === 409 && error.code === 'stale_record') return 'Otra persona cambió este paciente. Se actualizó la ficha; revisa y vuelve a intentarlo.'
  return error.message
}
