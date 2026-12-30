import { doseUnitLabel, type DoseContext, type Medication } from './prescriptionsApi'

/** Lo que aporta cada toma, en miligramos por tableta o por ml. */
interface Strength {
  mg: number
  per: 'unit' | 'ml'
}

const MILLIGRAMS: Record<string, number> = { mcg: 0.001, mg: 1, g: 1000 }
const PER_KG = '_kg'

const toNumber = (text: string) => Number(text.trim().replace(',', '.'))

export const formatAmount = (value: number) => String(Number(value.toFixed(value < 1 ? 3 : 2)))

/**
 * Interpreta la concentración escrita en el catálogo. Solo entiende formatos inequívocos («250 mg», «1,5 mg/ml»,
 * «250 mg/5 ml», «10 %» en líquidos). Ante cualquier otra cosa devuelve null y no se convierte a volumen.
 */
export function parseStrength(medication: Pick<Medication, 'form' | 'concentration'>): Strength | null {
  const text = (medication.concentration ?? '').trim().toLowerCase()
  const solid = medication.form === 'tablet' || medication.form === 'capsule'
  const liquid = ['injectable', 'oral_suspension', 'oral_solution'].includes(medication.form)

  const percent = /^(\d+(?:[.,]\d+)?)\s*%$/.exec(text)
  if (percent) return liquid ? { mg: toNumber(percent[1]) * 10, per: 'ml' } : null

  const match = /^(\d+(?:[.,]\d+)?)\s*(mcg|mg|g)(?:\s*\/\s*(\d+(?:[.,]\d+)?)?\s*ml)?$/.exec(text)
  if (!match) return null
  const mg = toNumber(match[1]) * MILLIGRAMS[match[2]]
  if (text.includes('/')) return { mg: mg / (match[3] ? toNumber(match[3]) : 1), per: 'ml' }

  return solid ? { mg, per: 'unit' } : null
}

export interface DoseLine {
  medication: Medication
  dose_amount: string
  dose_unit: string
  frequency_hours: string
  duration_days: string
}

export interface DosePreview {
  /** «200 mg por toma», más la equivalencia en ml o tabletas cuando se puede. */
  summary: string[]
  warnings: string[]
}

/**
 * Cálculo en vivo mientras se escribe la receta. Es una ayuda: el servidor vuelve a calcular y a avisar al guardar.
 */
export function previewDose(line: DoseLine, context: DoseContext): DosePreview | null {
  const amount = toNumber(line.dose_amount)
  // La reacción previa se avisa apenas se elige el medicamento, aunque aún no haya dosis.
  const known = [context.contraindications?.[line.medication.id], context.reactions?.[line.medication.id]].filter((message): message is string => Boolean(message))
  if (!(amount > 0) || line.dose_unit === '') return known.length > 0 ? { summary: [], warnings: known } : null

  const perKg = line.dose_unit.endsWith(PER_KG)
  const base = perKg ? line.dose_unit.slice(0, -PER_KG.length) : line.dose_unit
  const weight = context.weight_kg
  if (perKg && weight === null) return { summary: [], warnings: [...known, 'Falta el peso del paciente: no se puede calcular la dosis por kilo.'] }

  const total = perKg ? amount * (weight as number) : amount
  const unit = doseUnitLabel(base)
  const hours = Number(line.frequency_hours)
  const days = Number(line.duration_days)
  const summary = [`${formatAmount(total)} ${unit} por toma${perKg ? ` (${formatAmount(weight as number)} kg)` : ''}`]
  const warnings: string[] = [...known]

  const strength = parseStrength(line.medication)
  const volume = strength && base in MILLIGRAMS ? (total * MILLIGRAMS[base]) / strength.mg : null
  const presentation = strength?.per === 'ml' ? 'ml' : line.medication.form === 'capsule' ? 'cápsula(s)' : 'tableta(s)'
  if (volume !== null) summary.push(`≈ ${formatAmount(volume)} ${presentation} de ${line.medication.concentration}`)

  if (hours > 0 && days > 0) {
    const doses = Math.ceil((days * 24) / hours)
    summary.push(`Tratamiento: ${doses} tomas, ${volume !== null ? `${formatAmount(volume * doses)} ${presentation}` : `${formatAmount(total * doses)} ${unit}`} en total`)
  }

  const limit = context.limits.find((entry) => entry.medication_id === line.medication.id)
  if (limit) {
    const target = limit.unit.slice(0, -PER_KG.length)
    let perKilo: number | null = null
    if (weight !== null || perKg) {
      const value = perKg ? amount : amount / (weight as number)
      if (base === target) perKilo = value
      else if (base in MILLIGRAMS && target in MILLIGRAMS) perKilo = (value * MILLIGRAMS[base]) / MILLIGRAMS[target]
    }
    const label = `${doseUnitLabel(target)} por kilo`
    if (perKilo === null) warnings.push('No se puede comparar con el máximo de la especie. Revisa la dosis a mano.')
    else {
      if (perKilo > limit.max_per_dose + 0.0001) warnings.push(`${formatAmount(perKilo)} ${label} por toma supera el máximo de ${limit.max_per_dose}.`)
      const daily = hours > 0 ? (perKilo * 24) / hours : null
      if (daily !== null && limit.max_per_day !== null && daily > limit.max_per_day + 0.0001)
        warnings.push(`${formatAmount(daily)} ${label} al día supera el máximo diario de ${limit.max_per_day}.`)
    }
  }

  return { summary, warnings }
}
