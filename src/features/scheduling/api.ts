import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../../shared/api'
import type { AlertSeverity } from '../../shared/patients'

export type AppointmentStatus = 'requested' | 'pending' | 'confirmed' | 'waiting' | 'in_service' | 'done' | 'cancelled' | 'rescheduled' | 'no_show'
export type Priority = 'normal' | 'urgent'
export type Channel = 'phone' | 'walk_in' | 'whatsapp' | 'web' | 'other'

export interface Appointment {
  id: string
  code: string
  patient: { id: string; name: string | null; code: string | null; alert_level: AlertSeverity | null }
  client: { id: string; name: string | null }
  service: { id: string; name: string | null }
  staff: { id: string; name: string | null } | null
  resource: { id: string; name: string | null } | null
  /** Fecha y horas en hora local de la clínica. */
  date: string
  start_time: string
  end_time: string
  status: AppointmentStatus
  status_label: string
  allowed_next: { value: AppointmentStatus; label: string }[]
  status_reason: string | null
  visit_reason: string | null
  notes: string | null
  priority: Priority
  channel: Channel
  rescheduled_from_id: string | null
  lock_version: number
}

export interface ServiceOption {
  id: string
  name: string
  duration_minutes: number
  buffer_minutes: number
  resource_type: string | null
  resource_type_label: string | null
  is_active: boolean
  lock_version: number
}

export interface Professional {
  id: string
  name: string
  job_title: string | null
}

export interface ResourceOption {
  id: string
  name: string
  type: string
  type_label: string
}

export interface Slot {
  start: string
  end: string
}

export interface ReasonOption {
  code: string
  label: string
  requires_note: boolean
}

export interface BookInput {
  patient_id: string
  service_id: string
  staff_id?: string
  resource_id?: string
  date: string
  start_time: string
  visit_reason?: string
  notes?: string
  priority?: Priority
  channel?: Channel
  confirm?: boolean
}

export const schedulingKey = ['scheduling'] as const

export function useServices() {
  return useQuery({
    queryKey: [...schedulingKey, 'services'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: ServiceOption[] }>('/scheduling/services', { signal })).data,
  })
}

export function useProfessionals() {
  return useQuery({
    queryKey: [...schedulingKey, 'professionals'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: Professional[] }>('/scheduling/professionals', { signal })).data,
  })
}

export function useResources() {
  return useQuery({
    queryKey: [...schedulingKey, 'resources'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: ResourceOption[] }>('/scheduling/resources', { signal })).data,
  })
}

export function useAppointments(from: string, to: string, filters: { staffId: string; resourceId: string }) {
  const query = new URLSearchParams({ from, to })
  if (filters.staffId) query.set('staff_id', filters.staffId)
  if (filters.resourceId) query.set('resource_id', filters.resourceId)
  return useQuery({
    queryKey: [...schedulingKey, 'appointments', from, to, filters.staffId, filters.resourceId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: Appointment[] }>(`/scheduling/appointments?${query.toString()}`, { signal })).data,
    placeholderData: keepPreviousData,
  })
}

export function useSlots(params: { date: string; serviceId: string; staffId: string; resourceId: string }) {
  const query = new URLSearchParams({ date: params.date, service_id: params.serviceId })
  if (params.staffId) query.set('staff_id', params.staffId)
  if (params.resourceId) query.set('resource_id', params.resourceId)
  return useQuery({
    queryKey: [...schedulingKey, 'slots', params.date, params.serviceId, params.staffId, params.resourceId],
    queryFn: async ({ signal }) =>
      (await apiFetch<{ data: { date: string; open: boolean; holiday: string | null; slots: Slot[] } }>(`/scheduling/availability?${query.toString()}`, { signal })).data,
    enabled: params.serviceId !== '' && params.date !== '',
  })
}

export function useReasons(category: 'appointment_cancellation' | 'appointment_no_show') {
  return useQuery({
    queryKey: [...schedulingKey, 'reasons', category],
    queryFn: async ({ signal }) => (await apiFetch<{ data: ReasonOption[] }>(`/reasons?category=${category}`, { signal })).data,
    staleTime: 5 * 60_000,
  })
}

export function useAppointmentMutations() {
  const client = useQueryClient()
  // Cualquier cambio (o un choque con lo que hizo otra persona) deja el calendario y las horas libres al día.
  const refresh = () => client.invalidateQueries({ queryKey: schedulingKey })

  const book = useMutation({
    mutationFn: (input: BookInput) => apiFetch<{ data: Appointment }>('/scheduling/appointments', { method: 'POST', body: input }).then((response) => response.data),
    onSuccess: refresh,
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) void refresh()
    },
  })
  const transition = useMutation({
    mutationFn: (input: { id: string; to: AppointmentStatus; lockVersion: number; reasonCode?: string; reasonNote?: string }) =>
      apiFetch<{ data: Appointment }>(`/scheduling/appointments/${input.id}/transition`, {
        method: 'POST',
        body: { to: input.to, lock_version: input.lockVersion, reason_code: input.reasonCode, reason_note: input.reasonNote },
      }).then((response) => response.data),
    onSuccess: refresh,
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) void refresh()
    },
  })
  const reschedule = useMutation({
    mutationFn: (input: { id: string; lockVersion: number; date: string; startTime: string; reasonCode: string; reasonNote?: string }) =>
      apiFetch<{ data: Appointment }>(`/scheduling/appointments/${input.id}/reschedule`, {
        method: 'POST',
        body: { date: input.date, start_time: input.startTime, reason_code: input.reasonCode, reason_note: input.reasonNote, lock_version: input.lockVersion },
      }).then((response) => response.data),
    onSuccess: refresh,
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) void refresh()
    },
  })

  // La llegada se registra en Admisión; esta feature solo llama a la API y refresca la cola. El backend ya mueve la cita a «en espera».
  const arrive = useMutation({
    mutationFn: (appointmentId: string) =>
      apiFetch<{ data: { code: string } }>('/admission/admissions', { method: 'POST', body: { appointment_id: appointmentId } }).then((response) => response.data),
    onSuccess: () => {
      void refresh()
      void client.invalidateQueries({ queryKey: ['admission'] })
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) void refresh()
    },
  })

  return { book, transition, reschedule, arrive }
}

/** Mensaje claro para el formulario: los choques de horario y de estado traen su propia explicación. */
export function bookingMessage(error: unknown): string | null {
  if (!(error instanceof ApiError)) return error ? 'No se pudo guardar. Inténtalo de nuevo.' : null
  if (error.status === 422) return null
  return error.message
}
