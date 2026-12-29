import { block, buildBlankForm, fields, ruledLines, type BlankFormContext } from '../../shared/print'

/** Triaje en papel. `priorities` son las de la escala de la clínica; si no se pudieron cargar, queda un renglón. */
export function buildBlankTriage(priorities: string[], context: BlankFormContext): string {
  const body = [
    fields(['Fecha y hora de llegada', 'Paciente', 'Especie y raza', 'Peso (kg)', 'Titular', 'Teléfono']),
    block('Motivo de la visita', ruledLines(3)),
    block('Signos vitales', fields(['Temperatura (°C)', 'Frec. cardiaca (lpm)', 'Frec. respiratoria (rpm)', 'SpO₂ (%)', 'Presión sistólica', 'Presión diastólica', 'Glucosa (mg/dl)', 'Dolor'])),
    block('Lo observado (sin diagnosticar)', ruledLines(6)),
    block('Prioridad', priorities.length > 0 ? `<p>${priorities.map((priority) => `☐ ${priority}`).join('&nbsp;&nbsp;&nbsp; ')}</p>` : ruledLines(1)),
    block('Alergias conocidas y medicación que ya recibe', ruledLines(3)),
  ].join('')

  return buildBlankForm('Triaje', context, body)
}
