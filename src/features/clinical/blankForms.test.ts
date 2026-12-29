import { describe, expect, it } from 'vitest'
import type { EncounterFormDefinition } from './api'
import { buildBlankConsultation } from './blankConsultation'

const definition = {
  kinds: {}, general: { hydration: 'Hidratación' }, systems: { respiratory: 'Respiratorio' }, anamnesis: { an_diet: 'Alimentación' },
  statuses: { normal: 'Normal', abnormal: 'Anormal', not_evaluated: 'No evaluado' }, sources: {}, severities: { mild: 'Leve' }, prognoses: { good: 'Bueno' }, reporters: {},
} as unknown as EncounterFormDefinition

describe('hoja de consulta en blanco', () => {
  it('lleva las secciones de la pantalla y escapa el nombre de la clínica', () => {
    const html = buildBlankConsultation(definition, { organization: 'Patitas <SAC>', branch: 'Sede Central' })

    for (const text of ['Hidratación', 'Respiratorio', 'Alimentación', 'No evaluado', 'registro tardío', 'Patitas &lt;SAC&gt; · Sede Central']) expect(html).toContain(text)
    expect(html).not.toContain('<SAC>')
  })
})
