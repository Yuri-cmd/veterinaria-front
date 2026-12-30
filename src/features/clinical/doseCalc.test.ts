import { describe, expect, it } from 'vitest'
import { parseStrength, previewDose, type DoseLine } from './doseCalc'
import type { DoseContext, Medication } from './prescriptionsApi'

const medication = (form: string, concentration: string | null): Medication => ({
  id: 'M1', name: 'Amoxicilina', active_ingredient: 'Amoxicilina', form, concentration, presentation: null, is_controlled: false, is_active: true,
})
const line = (patch: Partial<DoseLine> = {}): DoseLine => ({
  medication: medication('oral_suspension', '250 mg/5 ml'), dose_amount: '20', dose_unit: 'mg_kg', frequency_hours: '12', duration_days: '7', ...patch,
})
const context = (patch: Partial<DoseContext> = {}): DoseContext => ({ weight_kg: 10, weight_measured_at: null, weight_stale: false, limits: [], ...patch })

describe('parseStrength', () => {
  it('entiende solo los formatos inequívocos', () => {
    expect(parseStrength(medication('tablet', '250 mg'))).toEqual({ mg: 250, per: 'unit' })
    expect(parseStrength(medication('oral_suspension', '1,5 mg/ml'))).toEqual({ mg: 1.5, per: 'ml' })
    expect(parseStrength(medication('oral_suspension', '250 mg/5 ml'))).toEqual({ mg: 50, per: 'ml' })
    expect(parseStrength(medication('injectable', '1 %'))).toEqual({ mg: 10, per: 'ml' })
    expect(parseStrength(medication('topical', '10 %'))).toBeNull()
    expect(parseStrength(medication('tablet', '250 mg + 62,5 mg'))).toBeNull()
    expect(parseStrength(medication('injectable', '500 mg'))).toBeNull()
  })
})

describe('previewDose', () => {
  it('calcula la toma, su volumen y el total del tratamiento', () => {
    expect(previewDose(line(), context())?.summary).toEqual(['200 mg por toma (10 kg)', '≈ 4 ml de 250 mg/5 ml', 'Tratamiento: 14 tomas, 56 ml en total'])
  })

  it('avisa cuando pasa el máximo por toma o por día', () => {
    const limits = [{ medication_id: 'M1', unit: 'mg_kg', max_per_dose: 25, max_per_day: 30 }]

    expect(previewDose(line(), context({ limits }))?.warnings).toEqual(['40 mg por kilo al día supera el máximo diario de 30.'])
    expect(previewDose(line({ dose_amount: '0.3', dose_unit: 'g', frequency_hours: '' }), context({ limits }))?.warnings).toEqual(['30 mg por kilo por toma supera el máximo de 25.'])
    expect(previewDose(line({ dose_amount: '1', dose_unit: 'tablet' }), context({ limits }))?.warnings[0]).toMatch(/a mano/)
  })

  it('sin peso no inventa una dosis por kilo', () => {
    expect(previewDose(line(), context({ weight_kg: null }))).toEqual({ summary: [], warnings: ['Falta el peso del paciente: no se puede calcular la dosis por kilo.'] })
  })
})

describe('previewDose con una reacción previa', () => {
  it('avisa apenas se elige el medicamento', () => {
    expect(previewDose(line({ dose_amount: '' }), context({ reactions: { M1: 'Ya reaccionó.' } }))).toEqual({ summary: [], warnings: ['Ya reaccionó.'] })
    expect(previewDose(line({ dose_amount: '' }), context({ contraindications: { M1: 'No se recomienda.' } }))).toEqual({ summary: [], warnings: ['No se recomienda.'] })
  })
})
