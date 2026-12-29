import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '../../shared/api'

export interface AdverseReaction {
  id: string
  medication: string | null
  active_ingredient: string | null
  severity: string
  severity_label: string
  description: string
  occurred_on: string
  recorded_by: string | null
  voided_at: string | null
  void_reason: string | null
}

export interface ReactionInput {
  patient_id: string
  medication_id: string
  prescription_id: string | null
  severity: string
  description: string
  occurred_on: string
  also_allergy: boolean
}

export function useReactionMutations() {
  const client = useQueryClient()
  // Una reacción cambia la historia, los avisos de las recetas y, a veces, las alergias.
  const onSuccess = () => client.invalidateQueries()

  return {
    record: useMutation({ mutationFn: (input: ReactionInput) => apiFetch('/pharmacy/reactions', { method: 'POST', body: input }), onSuccess }),
    void: useMutation({ mutationFn: ({ id, reason }: { id: string; reason: string }) => apiFetch(`/pharmacy/reactions/${id}/void`, { method: 'POST', body: { reason } }), onSuccess }),
  }
}
