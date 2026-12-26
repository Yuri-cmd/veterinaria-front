import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '../api'

export type AlertSeverity = 'info' | 'warning' | 'critical'
/** `manual` las escribe el personal; `allergy` y `chronic` salen solas de las alergias y condiciones crónicas vigentes. */
export type AlertOrigin = 'manual' | 'allergy' | 'chronic'

export interface PatientAlert {
  id: string
  origin: AlertOrigin
  kind: string
  severity: AlertSeverity
  title: string
  detail: string | null
  lock_version: number | null
}

export const SEVERITY_ALERT_LABEL: Record<AlertSeverity, string> = { info: 'Aviso', warning: 'Atención', critical: 'Importante' }

export const patientAlertsKey = (patientId: string) => ['patient-alerts', patientId] as const

/**
 * Alertas vigentes de un paciente, de la más importante a la menos. Sirve a agenda, admisión, consulta y
 * hospitalización: el servidor ya filtra lo clínico según el permiso de quien consulta.
 */
export function usePatientAlerts(patientId: string | null, enabled = true) {
  return useQuery({
    queryKey: patientAlertsKey(patientId ?? ''),
    queryFn: async ({ signal }) => (await apiFetch<{ data: PatientAlert[] }>(`/patients/${patientId}/alerts`, { signal })).data,
    enabled: enabled && patientId !== null,
  })
}
