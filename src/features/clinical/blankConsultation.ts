import { block, buildBlankForm, checkTable, fields, ruledLines, type BlankFormContext } from '../../shared/print'
import type { EncounterFormDefinition } from './api'

const choices = (values: Record<string, string>) => Object.values(values).map((value) => `☐ ${value}`)

/** Consulta en papel con las mismas secciones que la pantalla, para transcribirla sin pensar. */
export function buildBlankConsultation(definition: EncounterFormDefinition, context: BlankFormContext): string {
  const statuses = Object.values(definition.statuses)
  const body = [
    fields(['Fecha y hora de la atención', 'Paciente', 'Código', 'Especie y raza', 'Sexo', 'Peso (kg)', 'Titular', 'Teléfono', 'DNI o RUC']),
    block('Alergias y condiciones conocidas', ruledLines(2)),
    block('Motivo de consulta', ruledLines(2)),
    block('Anamnesis', fields(Object.values(definition.anamnesis))),
    block('Signos vitales', fields(['Temperatura (°C)', 'Frec. cardiaca (lpm)', 'Frec. respiratoria (rpm)', 'SpO₂ (%)', 'Presión (mmHg)', 'Glucosa (mg/dl)'])),
    block('Examen general', checkTable(Object.values(definition.general), statuses, 'Hallazgo')),
    block('Examen por sistemas', checkTable(Object.values(definition.systems), statuses, 'Hallazgo')),
    // La hoja se imprime a doble cara o en dos: la segunda repite a quién pertenece.
    '<div style="break-before:page"></div>',
    fields(['Paciente', 'Código', 'Fecha']),
    block('Evaluación', ruledLines(3)),
    block('Diagnósticos (presuntivo, diferencial o confirmado)', ruledLines(3)),
    block('Severidad y pronóstico', `<p>${[...choices(definition.severities), '—', ...choices(definition.prognoses)].join('&nbsp;&nbsp; ')}</p>`),
    block('Plan y tratamiento (medicamento, dosis, vía, cada cuánto, por cuántos días)', ruledLines(5)),
    block('Indicaciones al tutor y próximo control', ruledLines(3)),
  ].join('')

  return buildBlankForm('Consulta clínica', context, body)
}
