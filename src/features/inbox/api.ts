import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api'

export type TaskPriority = 'low' | 'normal' | 'high' | 'urgent'
export type TaskStatus = 'open' | 'in_progress' | 'done' | 'cancelled'
export type AlertSeverity = 'info' | 'warning' | 'critical'

export interface InboxTask {
  id: string
  type: string
  title: string
  description: string | null
  priority: TaskPriority
  status: TaskStatus
  assignee_user_id: string | null
  assignee_role: string | null
  due_at: string | null
  overdue: boolean
  /** Sobre qué trata la tarea (por ejemplo, la cita cancelada de una oferta de horario). */
  subject_type: string | null
  subject_id: string | null
  completed_at: string | null
  created_at: string | null
  lock_version: number
}

export interface InboxAlert {
  id: string
  type: string
  source: string
  severity: AlertSeverity
  title: string
  body: string | null
  requires_ack: boolean
  acknowledged: boolean
  acknowledged_at: string | null
  created_at: string | null
}

export interface InboxSummary {
  pending_tasks: number
  overdue_tasks: number
  unacknowledged_alerts: number
}

export type TaskListStatus = 'pending' | 'closed'

const inboxKey = ['inbox'] as const

/** Contadores de la campana. Se refrescan cada minuto: las tareas y alertas llegan de otros módulos. */
export function useInboxSummary(enabled = true) {
  return useQuery({
    queryKey: [...inboxKey, 'summary'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: InboxSummary }>('/inbox/summary', { signal })).data,
    enabled,
    refetchInterval: 60_000,
  })
}

export function useInboxTasks(status: TaskListStatus) {
  return useQuery({
    queryKey: [...inboxKey, 'tasks', status],
    queryFn: async ({ signal }) => (await apiFetch<{ data: InboxTask[] }>(`/inbox/tasks?status=${status}`, { signal })).data,
  })
}

export function useInboxAlerts() {
  return useQuery({
    queryKey: [...inboxKey, 'alerts'],
    queryFn: async ({ signal }) => (await apiFetch<{ data: InboxAlert[] }>('/inbox/alerts', { signal })).data,
  })
}

export type TaskAction = { task: InboxTask; action: 'start' | 'complete' } | { task: InboxTask; action: 'cancel'; note: string }

/** Cada acción envía la versión vista: si otra persona del rol ya la tomó o cerró, la API responde 409. */
export function useTaskAction() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: TaskAction) =>
      apiFetch(`/inbox/tasks/${input.task.id}/${input.action}`, {
        method: 'POST',
        body: { lock_version: input.task.lock_version, ...(input.action === 'cancel' ? { note: input.note } : {}) },
      }),
    // También tras un 409: la lista muestra el estado real.
    onSettled: () => queryClient.invalidateQueries({ queryKey: inboxKey }),
  })
}

export function useAcknowledgeAlert() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (alert: InboxAlert) => apiFetch(`/inbox/alerts/${alert.id}/acknowledge`, { method: 'POST' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: inboxKey }),
  })
}
