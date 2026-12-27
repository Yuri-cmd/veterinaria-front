import { describe, expect, it } from 'vitest'
import { buildLabelHtml, labelLink } from './label'

const PATIENT = { id: '01PAT', code: 'PAC-000012', name: 'Max <b>', description: 'Canino · Labrador' }
const CONTEXT = { organization: 'Veterinaria Demo', branch: 'Sede Central', origin: 'https://vms.test' }

describe('etiqueta del paciente', () => {
  it('el QR solo lleva el enlace a la ficha', () => {
    expect(labelLink('01PAT', 'https://vms.test')).toBe('https://vms.test/pacientes?ficha=01PAT')
  })

  it('trae clínica, nombre, código y QR, y escapa el texto', () => {
    const html = buildLabelHtml(PATIENT, CONTEXT, '<svg id="qr"></svg>')

    expect(html).toContain('Veterinaria Demo · Sede Central')
    expect(html).toContain('PAC-000012')
    expect(html).toContain('Canino · Labrador')
    expect(html).toContain('<svg id="qr"></svg>')
    expect(html).toContain('Max &lt;b&gt;')
    expect(html).not.toContain('Max <b>')
    expect(html).toContain('size: 60mm 40mm')
  })

  it('no incluye al titular ni datos clínicos', () => {
    const html = buildLabelHtml(PATIENT, CONTEXT, '<svg></svg>')

    expect(html).not.toMatch(/titular|tutor|alergia|tel[eé]fono/i)
  })
})
