/**
 * Datos de DEMOSTRACIÓN del panel. No vienen del servidor: sirven para ver el diseño mientras no existen la agenda
 * (H02), la hospitalización (H05) ni el laboratorio (H04). Se reemplazan por consultas a la API en cada hito.
 */
export type ConsultationStatus = 'consulta' | 'espera' | 'confirmada'

export interface DemoConsultation {
  time: string
  patient: string
  owner: string
  reason: string
  status: ConsultationStatus
}

export interface DemoStay {
  patient: string
  note: string
  box: string
  critical?: boolean
}

export const DEMO_CONSULTATIONS: readonly DemoConsultation[] = [
  { time: '09:30', patient: 'Max · Golden Retriever', owner: 'Carlos Mendoza', reason: 'Control postoperatorio', status: 'consulta' },
  { time: '10:00', patient: 'Luna · Gato Europeo', owner: 'Ana Lucía Torres', reason: 'Vacunación triple felina', status: 'espera' },
  { time: '10:30', patient: 'Rocky · Bulldog Francés', owner: 'Javier Rojas', reason: 'Revisión dermatológica', status: 'espera' },
  { time: '11:15', patient: 'Milo · Poodle Toy', owner: 'Valeria Gómez', reason: 'Profilaxis dental', status: 'confirmada' },
]

export const DEMO_STAYS: readonly DemoStay[] = [
  { patient: 'Kira · Mestizo', note: 'Medicación 10:30', box: 'UCI 01', critical: true },
  { patient: 'Simón · Siamés', note: 'Control térmico 11:00', box: 'BOX 02' },
  { patient: 'Bruno · Beagle', note: 'Alta estimada 16:00', box: 'BOX 04' },
]

export const STATUS_LABELS: Record<ConsultationStatus, string> = {
  consulta: 'En consulta',
  espera: 'En espera',
  confirmada: 'Confirmada',
}
