import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Switch } from './Switch'

describe('Switch', () => {
  it('expone su estado y avisa del nuevo valor al pulsarlo', async () => {
    const onChange = vi.fn()
    render(<Switch aria-label="Lunes: abierto" checked={false} onChange={onChange} />)
    const control = screen.getByRole('switch', { name: 'Lunes: abierto' })
    expect(control).not.toBeChecked()
    await userEvent.click(control)
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('no responde cuando está deshabilitado', async () => {
    const onChange = vi.fn()
    render(<Switch aria-label="Opción" checked disabled onChange={onChange} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Opción' }))
    expect(onChange).not.toHaveBeenCalled()
  })
})
