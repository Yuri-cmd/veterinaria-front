import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Input } from '../atoms'
import { FormField } from './FormField'

describe('FormField', () => {
  it('asocia la etiqueta con el control', () => {
    render(
      <FormField label="Nombre del propietario">
        {(controlProps) => <Input {...controlProps} />}
      </FormField>,
    )
    expect(screen.getByLabelText('Nombre del propietario')).toBeInTheDocument()
  })

  it('marca el control como inválido y muestra el error', () => {
    render(
      <FormField label="Documento" error="El DNI debe tener 8 dígitos">
        {(controlProps) => <Input {...controlProps} />}
      </FormField>,
    )
    const input = screen.getByLabelText('Documento')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('El DNI debe tener 8 dígitos')
  })
})
