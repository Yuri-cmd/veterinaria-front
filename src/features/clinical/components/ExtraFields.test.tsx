import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ExtraForm } from '../api'
import { ExtraFields } from './ExtraFields'

const forms: ExtraForm[] = [
  {
    id: 'F1',
    name: 'Control del perro',
    fields: [
      { key: 'a', label: 'Perímetro', type: 'number', unit: 'cm', options: [], required: true, value: null },
      { key: 'b', label: 'Come solo', type: 'yesno', unit: null, options: [], required: false, value: 'yes' },
    ],
  },
]

describe('ExtraFields', () => {
  it('envía cada respuesta con su formulario y campo', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup()
    render(<ExtraFields forms={forms} pending={{}} readOnly={false} onChange={onChange} />)

    await user.type(screen.getByLabelText('Perímetro (cm)'), '4')
    await user.click(screen.getByRole('radio', { name: 'No' }))

    expect(onChange).toHaveBeenCalledWith('F1.a', '4')
    expect(onChange).toHaveBeenCalledWith('F1.b', 'no')
  })

  it('cerrada solo se lee', () => {
    render(<ExtraFields forms={forms} pending={{}} readOnly onChange={vi.fn()} />)

    expect(screen.getByText('Sin responder')).toBeInTheDocument()
    expect(screen.getByText('Sí')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })
})
