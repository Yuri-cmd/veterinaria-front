import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { QuantityInput } from './QuantityInput'

describe('QuantityInput', () => {
  it('reporta la unidad junto con el valor al cambiar la cantidad', async () => {
    const onChange = vi.fn()
    render(
      <QuantityInput
        label="Dosis"
        value={{ value: null, unit: 'mg/kg' }}
        units={['mg/kg', 'mL']}
        onChange={onChange}
      />,
    )

    await userEvent.type(screen.getByRole('spinbutton', { name: 'Dosis' }), '5')

    expect(onChange).toHaveBeenLastCalledWith({ value: 5, unit: 'mg/kg' })
  })

  it('mantiene el valor al cambiar la unidad', async () => {
    const onChange = vi.fn()
    render(
      <QuantityInput
        label="Dosis"
        value={{ value: 2, unit: 'mg/kg' }}
        units={['mg/kg', 'mL']}
        onChange={onChange}
      />,
    )

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Dosis: unidad' }), 'mL')

    expect(onChange).toHaveBeenLastCalledWith({ value: 2, unit: 'mL' })
  })
})
