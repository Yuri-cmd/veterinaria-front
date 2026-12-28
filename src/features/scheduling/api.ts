import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiFetch } from '../../shared/api'
import type { AlertSeverity } from '../../shared/patients'
import type { Frequency } from './dates'
import type { TimeOfDay } from './labels'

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
  /** Si es parte de una serie de controles periódicos: cuál y en qué lugar. */
  series: { id: string; position: number; total: number } | null
  lock_version: number
}

export interface SeriesChange {
  changed: number
  untouched: number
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
  /** Repite la cita: `count` es el total de citas, la primera incluida. */
  recurrence?: { frequency: Frequency; count: number }
}

export interface SeriesResult {
  requested: number
  created: number
  skipped: { date: string; message: string }[]
}

export interface BookResult {
  appointment: Appointment
  /** Solo cuando se agendó una serie. */
  series: SeriesResult | null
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
    mutationFn: (input: BookInput): Promise<BookResult> =>
      apiFetch<{ data: Appointment; meta?: { series?: SeriesResult } }>('/scheduling/appointments', { method: 'POST', body: input }).then((response) => ({ appointment: response.data, series: response.meta?.series ?? null })),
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

  // «Esta y las siguientes» de una serie: todo o nada en el servidor. Devuelve cuántas citas cambiaron y cuántas no se tocaron.
  const cancelSeries = useMutation({
    mutationFn: (input: { id: string; lockVersion: number; reasonCode: string; reasonNote?: string }) =>
      apiFetch<{ data: SeriesChange }>(`/scheduling/appointments/${input.id}/series/cancel`, {
        method: 'POST',
        body: { reason_code: input.reasonCode, reason_note: input.reasonNote, lock_version: input.lockVersion },
      }).then((response) => response.data),
    onSuccess: refresh,
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) void refresh()
    },
  })
  const rescheduleSeries = useMutation({
    mutationFn: (input: { id: string; lockVersion: number; date: string; startTime: string; reasonCode: string; reasonNote?: string }) =>
      apiFetch<{ data: SeriesChange }>(`/scheduling/appointments/${input.id}/series/reschedule`, {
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

  return { book, transition, reschedule, cancelSeries, rescheduleSeries, arrive }
}

/** Mensaje claro para el formulario: los choques de horario y de estado traen su propia explicación. */
export function bookingMessage(error: unknown): string | null {
  if (!(error instanceof ApiError)) return error ? 'No se pudo guardar. Inténtalo de nuevo.' : null
  if (error.status === 422) return null
  return error.message
}

export type WaitingStatus = 'waiting' | 'booked' | 'cancelled'

export interface WaitingEntry {
  id: string
  patient: { id: string; name: string | null; code: string | null; alert_level: AlertSeverity | null }
  client: { id: string; name: string | null }
  service: { id: string; name: string | null }
  staff: { id: string; name: string | null } | null
  preferred_from: string
  preferred_to: string | null
  time_of_day: TimeOfDay
  priority: Priority
  notes: string | null
  status: WaitingStatus
  status_label: string
  status_reason: string | null
  appointment_id: string | null
  created_at: string | null
  lock_version: number
}

export interface WaitingInput {
  patient_id: string
  service_id: string
  staff_id?: string
  preferred_from: string
  preferred_to?: string
  time_of_day?: TimeOfDay
  priority?: Priority
  notes?: string
}

export function useWaitingList(status: WaitingStatus = 'waiting') {
  return useQuery({
    queryKey: [...schedulingKey, 'waiting-list', status],
    queryFn: async ({ signal }) => (await apiFetch<{ data: WaitingEntry[] }>(`/scheduling/waiting-list?status=${status}`, { signal })).data,
  })
}

export function useWaitingMutations() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: schedulingKey })
  const onError = (error: unknown) => {
    if (error instanceof ApiError && error.status === 409) void refresh()
  }

  const add = useMutation({
    mutationFn: (input: WaitingInput) => apiFetch<{ data: WaitingEntry }>('/scheduling/waiting-list', { method: 'POST', body: input }).then((response) => response.data),
    onSuccess: refresh,
    onError,
  })
  const book = useMutation({
    mutationFn: (input: { id: string; lockVersion: number; date: string; startTime: string; staffId?: string; resourceId?: string; confirm?: boolean; freedFrom?: string }) =>
      apiFetch<{ data: { id: string; code: string; date: string; start_time: string } }>(`/scheduling/waiting-list/${input.id}/book`, {
        method: 'POST',
        body: { date: input.date, start_time: input.startTime, staff_id: input.staffId, resource_id: input.resourceId, confirm: input.confirm, freed_from: input.freedFrom, lock_version: input.lockVersion },
      }).then((response) => response.data),
    onSuccess: refresh,
    onError,
  })
  const cancel = useMutation({
    mutationFn: (input: { id: string; lockVersion: number; note?: string }) =>
      apiFetch<{ data: WaitingEntry }>(`/scheduling/waiting-list/${input.id}/cancel`, { method: 'POST', body: { note: input.note, lock_version: input.lockVersion } }).then((response) => response.data),
    onSuccess: refresh,
    onError,
  })

  return { add, book, cancel }
}

export interface FreedSlot {
  slot: {
    appointment_id: string
    service: { id: string; name: string | null }
    date: string
    start_time: string
    end_time: string
    staff: { id: string; name: string | null } | null
    resource: { id: string; name: string | null } | null
    /** Falso si el horario ya se ocupó, se bloqueó o ya pasó. */
    free: boolean
  }
  entries: WaitingEntry[]
}

/** El horario que dejó una cita cancelada y a quién de la lista de espera se le puede ofrecer. */
export function useFreedSlot(appointmentId: string) {
  return useQuery({
    queryKey: [...schedulingKey, 'freed-slot', appointmentId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: FreedSlot }>(`/scheduling/appointments/${appointmentId}/freed-slot`, { signal })).data,
    retry: false,
  })
}

export type ReminderStatus = 'queued' | 'sent' | 'failed' | 'suppressed' | 'cancelled'

export interface Reminder {
  id: string
  channel: string
  channel_label: string
  status: ReminderStatus
  status_label: string
  /** Por qué no salió (o el último error), en español. */
  reason: string | null
  /** Correo con la parte local enmascarada: `a***@correo.com`. */
  to: string | null
  is_manual: boolean
  attempts: number
  sent_at: string | null
  next_attempt_at: string | null
  created_at: string | null
}

export function useReminders(appointmentId: string) {
  return useQuery({
    queryKey: [...schedulingKey, 'reminders', appointmentId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: Reminder[] }>(`/scheduling/appointments/${appointmentId}/reminders`, { signal })).data,
  })
}

export function useSendReminder(appointmentId: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch<{ data: Reminder }>(`/scheduling/appointments/${appointmentId}/reminders`, { method: 'POST' }).then((response) => response.data),
    onSettled: () => client.invalidateQueries({ queryKey: [...schedulingKey, 'reminders', appointmentId] }),
  })
}

export interface CalendarBlock {
  id: string
  resource: { id: string; name: string | null }
  starts_on: string
  starts_time: string
  ends_on: string
  ends_time: string
  reason: string
}

/** Bloqueos de recursos vigentes que tocan el rango que muestra el calendario. */
export function useCalendarBlocks(from: string, to: string, resourceId: string) {
  const query = new URLSearchParams({ from, to })
  if (resourceId) query.set('resource_id', resourceId)
  return useQuery({
    queryKey: [...schedulingKey, 'blocks', from, to, resourceId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: CalendarBlock[] }>(`/scheduling/resource-blocks?${query.toString()}`, { signal })).data,
    placeholderData: keepPreviousData,
  })
}
