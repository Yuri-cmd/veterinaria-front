import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Select } from './Select'

const OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'a', label: 'Alfa' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma' },
]

function Harness({ onChange = vi.fn(), initial = '' }: { onChange?: (value: string) => void; initial?: string }) {
  const [value, setValue] = useState(initial)

  return (
    <>
      <label htmlFor="sel">Letra</label>
      <Select
        id="sel"
        options={OPTIONS}
        value={value}
        onChange={(next) => {
          setValue(next)
          onChange(next)
        }}
      />
      <button type="button">otro</button>
    </>
  )
}

describe('Select', () => {
  it('muestra la opción elegida y se asocia a su etiqueta', () => {
    render(<Harness initial="b" />)

    expect(screen.getByRole('combobox', { name: 'Letra' })).toHaveTextContent('Beta')
  })

  it('abre la lista con el clic, marca la opción elegida y elige con el mouse', async () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} initial="a" />)
    const trigger = screen.getByRole('combobox', { name: 'Letra' })

    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('option', { name: 'Alfa' })).toHaveAttribute('aria-selected', 'true')

    await userEvent.click(screen.getByRole('option', { name: 'Gamma' }))

    expect(onChange).toHaveBeenCalledWith('c')
    expect(trigger).toHaveTextContent('Gamma')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('funciona solo con el teclado: flechas, Enter y Escape', async () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    const user = userEvent.setup()

    await user.tab()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(onChange).toHaveBeenCalledWith('b')

    await user.keyboard('{ArrowDown}{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox')).toHaveTextContent('Beta')
  })

  it('anuncia la opción activa para lectores de pantalla', async () => {
    render(<Harness initial="a" />)
    const trigger = screen.getByRole('combobox')

    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Alfa' }).id)

    await userEvent.keyboard('{ArrowDown}')
    expect(trigger).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Beta' }).id)
  })

  it('las letras saltan a la opción que empieza así', async () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    const user = userEvent.setup()

    await user.tab()
    await user.keyboard('g{Enter}')

    expect(onChange).toHaveBeenCalledWith('c')
  })

  it('se cierra al hacer clic fuera y con Tab', async () => {
    render(<Harness />)
    const user = userEvent.setup()

    await user.click(screen.getByRole('combobox'))
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    await user.click(document.body)
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    await user.click(screen.getByRole('combobox'))
    await user.tab()
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('un valor sin opción muestra el texto de ayuda', () => {
    render(<Select options={OPTIONS} value="zzz" onChange={() => {}} placeholder="Elige una letra" aria-label="Letra" />)

    expect(screen.getByRole('combobox', { name: 'Letra' })).toHaveTextContent('Elige una letra')
  })
})
