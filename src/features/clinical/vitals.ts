import type { VitalReading } from './api'

/** Texto corto de una toma: solo lo que se midió, con su unidad. */
export function describeVitals(reading: VitalReading): string {
  return [
    reading.weight_kg !== null && `Peso ${reading.weight_kg} kg`,
    reading.temperature_c !== null && `Temp. ${reading.temperature_c} °C`,
    reading.heart_rate !== null && `FC ${reading.heart_rate} lpm`,
    reading.respiratory_rate !== null && `FR ${reading.respiratory_rate} rpm`,
    reading.bp_systolic !== null && `PA ${reading.bp_systolic}/${reading.bp_diastolic ?? '—'} mmHg`,
    reading.spo2 !== null && `SpO₂ ${reading.spo2} %`,
  ]
    .filter(Boolean)
    .join(' · ')
}
