import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SegmentedControl } from './SegmentedControl'

const OPTIONS = [
  { value: 'a', label: 'Uno' },
  { value: 'b', label: 'Dos' },
]

describe('SegmentedControl', () => {
  it('marca la opción elegida y avisa al elegir otra', async () => {
    const onChange = vi.fn()
    render(<SegmentedControl label="Nivel" options={OPTIONS} value="a" onChange={onChange} />)
    expect(screen.getByRole('radio', { name: 'Uno' })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: 'Dos' }))
    expect(onChange).toHaveBeenCalledWith('b')
  })

  it('sin valor no marca ninguna y no responde si está deshabilitado', async () => {
    const onChange = vi.fn()
    render(<SegmentedControl label="Nivel" options={OPTIONS} value={null} onChange={onChange} disabled />)
    expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Uno' }))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('una opción que no aplica se ve deshabilitada y las flechas la saltan', async () => {
    const onChange = vi.fn()
    const options = [
      { value: 'a', label: 'Uno' },
      { value: 'b', label: 'Dos', disabled: true },
      { value: 'c', label: 'Tres' },
    ]
    render(<SegmentedControl label="Nivel" options={options} value="a" onChange={onChange} />)
    expect(screen.getByRole('radio', { name: 'Dos' })).toBeDisabled()
    screen.getByRole('radio', { name: 'Uno' }).focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(onChange).toHaveBeenCalledWith('c')
  })
})
