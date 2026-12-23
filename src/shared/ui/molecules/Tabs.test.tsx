import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { Tabs } from './Tabs'

const ITEMS = [
  { value: 'a', label: 'Uno' },
  { value: 'b', label: 'Dos' },
  { value: 'c', label: 'Tres' },
]

function Harness() {
  const [value, setValue] = useState('a')
  return <Tabs label="Secciones" items={ITEMS} value={value} onChange={setValue} />
}

describe('Tabs', () => {
  it('marca la pestaña activa y cambia al hacer clic', async () => {
    render(<Harness />)
    expect(screen.getByRole('tab', { name: 'Uno' })).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(screen.getByRole('tab', { name: 'Dos' }))
    expect(screen.getByRole('tab', { name: 'Dos' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Uno' })).toHaveAttribute('aria-selected', 'false')
  })

  it('se mueve con las flechas, dando vuelta en los extremos, y solo la activa entra en el orden de tabulación', async () => {
    render(<Harness />)
    screen.getByRole('tab', { name: 'Uno' }).focus()
    await userEvent.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'Tres' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Tres' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: 'Uno' })).toHaveAttribute('tabindex', '-1')
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Uno' })).toHaveAttribute('aria-selected', 'true')
  })
})
