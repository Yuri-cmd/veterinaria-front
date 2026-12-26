import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { PatientAlert } from './alerts'
import { AlertLevelBadge, PatientAlertList } from './PatientAlertList'

const ALERT = (over: Partial<PatientAlert>): PatientAlert => ({ id: 'X', origin: 'manual', kind: 'handling_risk', severity: 'warning', title: 'Aviso', detail: null, lock_version: 1, ...over })

describe('PatientAlertList', () => {
  it('no pinta nada sin alertas', () => {
    const { container } = render(<PatientAlertList alerts={[]} />)

    expect(container).toBeEmptyDOMElement()
  })

  it('el banner dice la importancia a los lectores de pantalla y muestra el detalle', () => {
    render(<PatientAlertList alerts={[ALERT({ severity: 'critical', title: 'Muerde', detail: 'Usar bozal.' })]} />)

    expect(screen.getByText('Importante:')).toBeInTheDocument()
    expect(screen.getByText('Muerde')).toBeInTheDocument()
    expect(screen.getByText('Usar bozal.')).toBeInTheDocument()
  })

  it('las etiquetas compactas muestran solo el título', () => {
    render(<PatientAlertList variant="chips" alerts={[ALERT({ id: '1', title: 'Muerde' }), ALERT({ id: '2', origin: 'allergy', title: 'Alergia: Pollo' })]} />)

    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('Alergia: Pollo')).toBeInTheDocument()
  })

  it('la marca de listas solo aparece si hay nivel', () => {
    const { rerender } = render(<AlertLevelBadge level={null} />)
    expect(screen.queryByText('Atención')).not.toBeInTheDocument()

    rerender(<AlertLevelBadge level="warning" />)
    expect(screen.getByText('Atención')).toBeInTheDocument()
  })
})
