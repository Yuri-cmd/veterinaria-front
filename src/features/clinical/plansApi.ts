import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api'

export interface PlanEvent {
  id: string
  kind: 'created' | 'modified' | 'status' | 'follow_up'
  adherence: 'good' | 'partial' | 'poor' | null
  note: string | null
  status_label: string | null
  author: string | null
  at: string
}

export interface TreatmentPlan {
  id: string
  title: string
  instructions: string | null
  starts_on: string
  ends_on: string | null
  next_control_on: string | null
  status: 'pending' | 'in_progress' | 'finished' | 'suspended' | 'cancelled'
  status_label: string
  status_reason: string | null
  transitions: TreatmentPlan['status'][]
  prescription_id: string | null
  prescription_code: string | null
  prescription_status_label: string | null
  prescription_medications: string[]
  author: string | null
  lock_version: number
  events: PlanEvent[]
}

export interface PlanInput {
  title: string
  instructions: string | null
  starts_on: string
  ends_on: string | null
  next_control_on: string | null
  prescription_id: string | null
}

const plansKey = ['treatment-plans'] as const

export function useTreatmentPlans(patientId: string) {
  return useQuery({
    queryKey: [...plansKey, patientId],
    queryFn: async ({ signal }) => (await apiFetch<{ data: TreatmentPlan[] }>(`/pharmacy/treatment-plans?patient_id=${patientId}`, { signal })).data,
  })
}

export function usePlanMutations() {
  const client = useQueryClient()
  // También refresca cuando falla: un 409 significa que la lista que se ve ya cambió.
  const onSettled = () => client.invalidateQueries({ queryKey: plansKey })
  const base = '/pharmacy/treatment-plans'

  return {
    create: useMutation({ mutationFn: (input: PlanInput & { patient_id: string; encounter_id: string | null }) => apiFetch(base, { method: 'POST', body: input }), onSettled }),
    update: useMutation({
      mutationFn: ({ id, ...input }: PlanInput & { id: string; lock_version: number }) => apiFetch(`${base}/${id}`, { method: 'PATCH', body: input }),
      onSettled,
    }),
    status: useMutation({
      mutationFn: ({ id, ...input }: { id: string; status: TreatmentPlan['status']; reason: string | null; lock_version: number }) =>
        apiFetch(`${base}/${id}/status`, { method: 'POST', body: input }),
      onSettled,
    }),
    followUp: useMutation({
      mutationFn: ({ id, ...input }: { id: string; adherence: string | null; note: string }) => apiFetch(`${base}/${id}/follow-ups`, { method: 'POST', body: input }),
      onSettled,
    }),
  }
}
