import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../../shared/api'
import { patientAlertsKey, type AlertSeverity, type PatientAlert } from '../../shared/patients'

export type PatientStatus = 'active' | 'inactive' | 'deceased' | 'merged'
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
  /** Emergencia: llegó sin titular conocido y espera fusionarse con su expediente. */
  is_provisional: boolean
  microchip: string | null
  /** Importancia de la alerta más alta del paciente, según lo que quien consulta puede ver. */
  alert_level: AlertSeverity | null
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

export type GuardianStatus = 'active' | 'scheduled' | 'ended'

/** Una persona vinculada al paciente: el titular principal o un responsable alterno con su alcance, respaldo y vigencia. */
export type PatientOwnerLink = Required<OwnerInput> & {
  full_name: string | null
  evidence: string | null
  starts_at: string | null
  ends_at: string | null
  ended_at: string | null
  status: GuardianStatus
  granted_at: string | null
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
  owners: PatientOwnerLink[]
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

// ── Responsables alternos y autorizaciones ───────────────────────────────────────────────────────────────────────

export type GuardianRelationship = Exclude<Relationship, 'owner'>

export interface GuardianInput {
  relationship: GuardianRelationship
  can_pick_up: boolean
  can_receive_info: boolean
  can_receive_results: boolean
  can_authorize_procedures: boolean
  /** Con qué se respalda la autorización. */
  evidence: string
  starts_at: string | null
  ends_at: string | null
}

/** Alta, cambio y término de la autorización de un responsable alterno. Refresca la ficha del paciente. */
export function useGuardianMutations(patientId: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: patientsKey })

  return {
    save: useMutation({
      mutationFn: async ({ clientId, input, isNew }: { clientId: string; input: GuardianInput; isNew: boolean }) =>
        (
          await apiFetch<{ data: PatientOwnerLink }>(isNew ? `/patients/${patientId}/guardians` : `/patients/${patientId}/guardians/${clientId}`, {
            method: isNew ? 'POST' : 'PUT',
            body: isNew ? { ...input, client_id: clientId } : input,
          })
        ).data,
      onSettled: refresh,
    }),
    end: useMutation({
      mutationFn: async (clientId: string) => (await apiFetch<{ data: PatientOwnerLink }>(`/patients/${patientId}/guardians/${clientId}/end`, { method: 'POST' })).data,
      onSettled: refresh,
    }),
  }
}

// ── Verificación de identidad (R14) ────────────────────────────────────────────────────────────────────────────

export type VerificationScope = 'pick_up' | 'receive_info' | 'receive_results' | 'authorize_procedures'
export type VerificationChannel = 'phone' | 'whatsapp' | 'in_person' | 'email'
export type VerificationMethod = 'document_and_pet' | 'callback' | 'in_person_id' | 'other'

export interface IdentityVerification {
  id: string
  person: { id: string; name: string } | null
  scope: VerificationScope
  scope_label: string
  channel: VerificationChannel
  method: VerificationMethod
  outcome: 'verified' | 'denied'
  authorized: boolean
  reason: string | null
  caller_phone: string | null
  phone_matches: boolean | null
  note: string | null
  verified_by: { id: string; name: string } | null
  created_at: string
}

export interface VerificationInput {
  client_id: string | null
  scope: VerificationScope
  channel: VerificationChannel
  method: VerificationMethod
  caller_phone?: string | null
  note?: string | null
}

const verificationsKey = (patientId: string) => ['patients', 'verifications', patientId] as const

export function useVerifications(patientId: string, enabled: boolean) {
  return useQuery({
    queryKey: verificationsKey(patientId),
    queryFn: async ({ signal }) => (await apiFetch<{ data: IdentityVerification[] }>(`/patients/${patientId}/verifications`, { signal })).data,
    enabled,
  })
}

/** Registra quién pidió algo, cómo se comprobó y si estaba autorizado; devuelve el resultado para mostrarlo al instante. */
export function useRecordVerification(patientId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: VerificationInput) => (await apiFetch<{ data: IdentityVerification }>(`/patients/${patientId}/verifications`, { method: 'POST', body: input })).data,
    onSettled: () => queryClient.invalidateQueries({ queryKey: verificationsKey(patientId) }),
  })
}

// ── Antecedentes y alergias (información clínica, con permisos propios) ──────────────────────────────────────────

export type BackgroundSource = 'owner' | 'previous_vet' | 'document' | 'own_clinic'
export type BackgroundStatus = 'active' | 'resolved' | 'entered_in_error'
export type HistoryKind = 'medical' | 'surgical' | 'chronic' | 'behavior' | 'nutrition' | 'other'
export type AllergyCategory = 'drug' | 'food' | 'environmental' | 'other'
export type AllergySeverity = 'mild' | 'moderate' | 'severe' | 'life_threatening'

interface BackgroundRecord {
  id: string
  source: BackgroundSource
  status: BackgroundStatus
  status_reason: string | null
  confirmed_at: string | null
  confirmed_by: { id: string; name: string | null } | null
  created_by: { id: string; name: string | null } | null
  created_at: string
  lock_version: number
}

export interface HistoryItem extends BackgroundRecord {
  kind: HistoryKind
  title: string
  detail: string | null
  occurred_on: string | null
}

export interface Allergy extends BackgroundRecord {
  category: AllergyCategory
  substance: string
  severity: AllergySeverity
  reaction: string | null
}

export interface PatientBackground {
  history: HistoryItem[]
  allergies: Allergy[]
}

export interface HistoryInput {
  kind: HistoryKind
  title: string
  detail: string | null
  occurred_on: string | null
  source: BackgroundSource
}

export interface AllergyInput {
  category: AllergyCategory
  substance: string
  severity: AllergySeverity
  reaction: string | null
  source: BackgroundSource
}

/** Cambio de estado de un registro: resolverlo, reactivarlo o marcarlo como error (con motivo). */
export interface StatusChange {
  status: BackgroundStatus
  status_reason?: string
}

/** Resumen de una pantalla para una urgencia. Lo clínico y el teléfono llegan solo si quien consulta tiene permiso. */
export interface EmergencySummary {
  patient: {
    id: string
    code: string
    name: string
    species: string
    breed: string | null
    sex: string | null
    reproductive_status: string | null
    age: string | null
    color: string | null
    microchip: string | null
    status: PatientStatus
    is_provisional: boolean
    last_weight_kg: string | null
    last_weight_at: string | null
  }
  owner: { client_id: string; full_name: string | null; phone: string | null } | null
  alerts: PatientAlert[]
  allergies: { substance: string; severity: AllergySeverity }[]
  conditions: string[]
  clinical_included: boolean
  generated_at: string
}

export function useEmergencySummary(patientId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['patients', 'emergency-summary', patientId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: EmergencySummary }>(`/patients/${patientId}/emergency-summary`, { signal })).data,
    enabled,
  })
}

const backgroundKey = (patientId: string) => ['patients', 'background', patientId] as const

export function usePatientBackground(patientId: string, enabled: boolean) {
  return useQuery({
    queryKey: backgroundKey(patientId),
    queryFn: async ({ signal }) => (await apiFetch<{ data: PatientBackground }>(`/patients/${patientId}/background`, { signal })).data,
    enabled,
  })
}

/** Alta, edición, cambio de estado y confirmación de antecedentes y alergias de un paciente. */
export function useBackgroundMutations(patientId: string) {
  const queryClient = useQueryClient()
  // Las alergias y los antecedentes crónicos también alimentan las alertas y la marca de la lista.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: backgroundKey(patientId) }),
      queryClient.invalidateQueries({ queryKey: patientAlertsKey(patientId) }),
      queryClient.invalidateQueries({ queryKey: [...patientsKey, 'list'] }),
    ])
  const base = `/patients/${patientId}`
  const send = async (method: 'POST' | 'PUT', path: string, body: unknown) => (await apiFetch<{ data: unknown }>(`${base}/${path}`, { method, body })).data

  return {
    saveHistory: useMutation({
      mutationFn: ({ item, input, confirm, change }: { item?: HistoryItem; input: HistoryInput; confirm?: boolean; change?: StatusChange }) =>
        item
          ? send('PUT', `history/${item.id}`, { ...input, ...change, confirm, lock_version: item.lock_version })
          : send('POST', 'history', { ...input, confirm }),
      onSettled: refresh,
    }),
    confirmHistory: useMutation({
      mutationFn: (item: HistoryItem) => send('POST', `history/${item.id}/confirm`, { lock_version: item.lock_version }),
      onSettled: refresh,
    }),
    saveAllergy: useMutation({
      mutationFn: ({ item, input, confirm, change }: { item?: Allergy; input: AllergyInput; confirm?: boolean; change?: StatusChange }) =>
        item
          ? send('PUT', `allergies/${item.id}`, { ...input, ...change, confirm, lock_version: item.lock_version })
          : send('POST', 'allergies', { ...input, confirm }),
      onSettled: refresh,
    }),
    confirmAllergy: useMutation({
      mutationFn: (item: Allergy) => send('POST', `allergies/${item.id}/confirm`, { lock_version: item.lock_version }),
      onSettled: refresh,
    }),
  }
}

/** Mensaje general de un error de antecedentes o alergias; los 422 se muestran bajo cada campo. */
export function backgroundMessage(error: unknown): string | null {
  if (!error) return null
  if (!(error instanceof ApiError)) return 'No se pudo guardar. Inténtalo de nuevo.'
  if (error.status === 422) return null
  if (error.status === 409 && error.code === 'stale_record') return 'Otra persona cambió este registro. Se actualizó la lista; revisa y vuelve a intentarlo.'
  return error.message
}

// ── Alertas manuales (riesgo de manejo y restricción) ───────────────────────────────────────────────────────────

export type AlertKind = 'handling_risk' | 'restriction'

export interface ManualAlert {
  id: string
  kind: AlertKind
  severity: AlertSeverity
  title: string
  detail: string | null
  status: BackgroundStatus
  status_reason: string | null
  created_by: { id: string; name: string | null } | null
  created_at: string
  lock_version: number
}

export interface AlertInput {
  kind: AlertKind
  severity: AlertSeverity
  title: string
  detail: string | null
}

const manageKey = (patientId: string) => ['patients', 'alerts-manage', patientId] as const

/** Todas las alertas manuales (también resueltas y corregidas), para quien las administra. */
export function useManualAlerts(patientId: string, enabled: boolean) {
  return useQuery({
    queryKey: manageKey(patientId),
    queryFn: async ({ signal }) => (await apiFetch<{ data: ManualAlert[] }>(`/patients/${patientId}/alerts/manage`, { signal })).data,
    enabled,
  })
}

/** Alta, edición y cambio de estado de una alerta manual. */
export function useAlertMutations(patientId: string) {
  const queryClient = useQueryClient()
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: manageKey(patientId) }),
      queryClient.invalidateQueries({ queryKey: patientAlertsKey(patientId) }),
      queryClient.invalidateQueries({ queryKey: [...patientsKey, 'list'] }),
    ])

  return {
    saveAlert: useMutation({
      mutationFn: async ({ item, input, change }: { item?: ManualAlert; input: AlertInput; change?: StatusChange }) =>
        (
          await apiFetch<{ data: ManualAlert }>(item ? `/patients/${patientId}/alerts/${item.id}` : `/patients/${patientId}/alerts`, {
            method: item ? 'PUT' : 'POST',
            body: item ? { ...input, ...change, lock_version: item.lock_version } : input,
          })
        ).data,
      onSettled: refresh,
    }),
  }
}
