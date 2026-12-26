import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../../shared/api'
import type { AlertSeverity } from '../../shared/patients'

export type AdmissionStatus = 'waiting' | 'in_triage' | 'waiting_care' | 'in_care' | 'done' | 'cancelled'
export type AdmissionPriority = 'critical' | 'emergency' | 'urgent' | 'priority' | 'scheduled'
export type DestinationCode = 'wait' | 'consult' | 'emergency' | 'hospitalization' | 'referral'

export interface Admission {
  id: string
  code: string
  status: AdmissionStatus
  status_label: string
  allowed_next: { value: AdmissionStatus; label: string }[]
  priority: AdmissionPriority
  priority_label: string
  patient: { id: string; name: string | null; code: string | null; alert_level: AlertSeverity | null }
  client: { id: string; name: string | null }
  appointment: { id: string; code: string | null } | null
  staff: { id: string; name: string | null } | null
  visit_reason: string | null
  destination: DestinationCode | null
  destination_label: string | null
  destination_note: string | null
  status_reason: string | null
  triaged: boolean
  /** Banderas clínicas: solo llegan a quien hace triaje. */
  flags: string[]
  arrived_at: string
  arrived_time: string
  waiting_minutes: number
  lock_version: number
}

export interface VitalSign {
  id: string
  time: string
  weight_kg: string | null
  temperature_c: string | null
  heart_rate: number | null
  respiratory_rate: number | null
  bp_systolic: number | null
  bp_diastolic: number | null
  spo2: number | null
  note: string | null
  measured_by: string | null
}

export interface TriageSheet {
  id: string
  consciousness: string | null
  hydration: string | null
  mucous: string | null
  capillary_refill: string | null
  pain: number | null
  mobility: string | null
  breathing: string | null
  flags: string[]
  observation: string | null
  assessed_by: string | null
  assessed_time: string
}

export interface AdmissionDetail extends Admission {
  priority_history: { from: string | null; to: string; note: string | null; at: string; at_time: string }[]
  /** Solo para quien hace triaje. */
  vitals?: VitalSign[]
  triage?: TriageSheet[]
}

interface Option {
  value: string
  label: string
}

export interface TriageScales {
  scales: Record<string, Option[]>
  /** Nombre de cada código (también de opciones desactivadas), para mostrar triajes antiguos. */
  labels: Record<string, Record<string, string>>
  flags: Option[]
  priorities: { value: AdmissionPriority; label: string }[]
  destinations: { value: DestinationCode; label: string }[]
  vital_units: Record<string, string>
}

export interface ReceivableAppointment {
  id: string
  code: string
  start_time: string
  patient: { id: string; name: string | null; code: string | null }
  client: { name: string | null }
  service: { name: string | null }
  visit_reason: string | null
}

export interface ReasonOption {
  code: string
  label: string
  requires_note: boolean
}

export interface ArriveInput {
  appointment_id?: string
  patient_id?: string
  priority?: AdmissionPriority
  visit_reason?: string
}

export interface VitalsInput {
  weight_kg?: number
  temperature_c?: number
  heart_rate?: number
  respiratory_rate?: number
  bp_systolic?: number
  bp_diastolic?: number
  spo2?: number
}

export interface TriageInput {
  consciousness?: string
  hydration?: string
  mucous?: string
  capillary_refill?: string
  mobility?: string
  breathing?: string
  pain?: number
  flags?: string[]
  observation?: string
  priority?: AdmissionPriority
  vitals?: VitalsInput
}

export const admissionKey = ['admission'] as const

/**
 * La cola se refresca sola: cada 15 s por sondeo y, si el tiempo real está conectado, solo cada minuto como red de
 * seguridad (los avisos de Reverb la refrescan al instante).
 */
export function useAdmissions(live = false) {
  return useQuery({
    queryKey: [...admissionKey, 'queue'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: Admission[] }>('/admission/admissions', { signal })).data,
    refetchInterval: live ? 60_000 : 15_000,
    placeholderData: keepPreviousData,
  })
}

/** Emergencia: crea un paciente provisional (datos mínimos, sin titular) para poder admitirlo ya. Se fusiona después con su expediente. */
export function useProvisionalPatient() {
  return useMutation({
    mutationFn: (input: { species: string; color?: string; notes?: string }) =>
      apiFetch<{ data: { id: string; name: string; code: string } }>('/patients/provisional', { method: 'POST', body: input }).then((response) => response.data),
  })
}

export function useAdmission(id: string) {
  return useQuery({
    queryKey: [...admissionKey, 'detail', id],
    queryFn: async ({ signal }) => (await apiFetch<{ data: AdmissionDetail }>(`/admission/admissions/${id}`, { signal })).data,
  })
}

export function useScales() {
  return useQuery({
    queryKey: [...admissionKey, 'scales'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: TriageScales }>('/admission/scales', { signal })).data,
    staleTime: 10 * 60_000,
  })
}

/** Citas de hoy que aún no llegaron. Solo se piden si la persona puede ver la agenda. */
export function useReceivableAppointments(enabled: boolean) {
  const today = new Date().toLocaleDateString('en-CA')
  return useQuery({
    queryKey: [...admissionKey, 'receivable', today],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: ReceivableAppointment[] }>(`/scheduling/appointments?from=${today}&to=${today}&status=requested,pending,confirmed`, { signal })).data,
    enabled,
  })
}

export function useCancellationReasons() {
  return useQuery({
    queryKey: [...admissionKey, 'reasons'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: ReasonOption[] }>('/reasons?category=admission_cancellation', { signal })).data,
    staleTime: 5 * 60_000,
  })
}

export function useAdmissionMutations() {
  const client = useQueryClient()
  // Un cambio (o un choque con lo que hizo otra persona) deja la cola y el detalle al día.
  const refresh = () => client.invalidateQueries({ queryKey: admissionKey })
  const onError = (error: unknown) => {
    if (error instanceof ApiError && error.status === 409) void refresh()
  }
  const post = <T,>(path: string, body: unknown) => apiFetch<{ data: T }>(path, { method: 'POST', body }).then((response) => response.data)

  return {
    arrive: useMutation({ mutationFn: (input: ArriveInput) => post<Admission>('/admission/admissions', input), onSuccess: refresh, onError }),
    triage: useMutation({ mutationFn: ({ id, input }: { id: string; input: TriageInput }) => post<Admission>(`/admission/admissions/${id}/triage`, input), onSuccess: refresh, onError }),
    destination: useMutation({
      mutationFn: ({ id, destination, note }: { id: string; destination: DestinationCode; note?: string }) => post<Admission>(`/admission/admissions/${id}/destination`, { destination, note }),
      onSuccess: refresh,
      onError,
    }),
    transition: useMutation({
      mutationFn: (input: { id: string; to: AdmissionStatus; lockVersion: number; reasonCode?: string; reasonNote?: string }) =>
        post<Admission>(`/admission/admissions/${input.id}/transition`, { to: input.to, lock_version: input.lockVersion, reason_code: input.reasonCode, reason_note: input.reasonNote }),
      onSuccess: refresh,
      onError,
    }),
  }
}

/** Mensaje claro para el formulario: los choques de estado traen su propia explicación. */
export function admissionMessage(error: unknown): string | null {
  if (error instanceof ApiError) {
    if (error.status === 409 || error.status === 403) return error.message
    if (error.status === 422) return null
    return 'No se pudo completar la operación. Inténtalo de nuevo.'
  }
  return error ? 'No se pudo completar la operación. Inténtalo de nuevo.' : null
}
