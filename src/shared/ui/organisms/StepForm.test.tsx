import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { StepForm } from './StepForm'

function setup(props: Partial<Parameters<typeof StepForm>[0]> = {}, firstValid = true) {
  const onSubmit = vi.fn()
  const onCancel = vi.fn()
  render(
    <StepForm
      title="Alta"
      submitLabel="Crear"
      pending={false}
      onSubmit={onSubmit}
      onCancel={onCancel}
      steps={[
        { label: 'Uno', valid: firstValid, content: <p>Contenido uno</p>, errorFields: ['a'] },
        { label: 'Dos', valid: true, content: <p>Contenido dos</p>, errorFields: ['b'] },
      ]}
      {...props}
    />,
  )
  return { onSubmit, onCancel }
}

describe('StepForm', () => {
  it('muestra un paso a la vez, marca el actual y solo envía en el último', async () => {
    const { onSubmit } = setup()
    const user = userEvent.setup()

    expect(screen.getByText('Contenido uno')).toBeInTheDocument()
    expect(screen.queryByText('Contenido dos')).not.toBeInTheDocument()
    expect(screen.getByText('Uno').closest('li')).toHaveAttribute('aria-current', 'step')
    expect(screen.queryByRole('button', { name: 'Atrás' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByText('Contenido dos')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Crear' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('no avanza mientras el paso esté incompleto', () => {
    setup({}, false)
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled()
  })

  it('vuelve al paso que tiene el error del servidor', () => {
    setup({ errors: { b: 'Dato inválido' } })
    expect(screen.getByText('Contenido dos')).toBeInTheDocument()
  })

  it('cancela desde cualquier paso y muestra el resumen solo al final', async () => {
    const { onCancel } = setup({ summary: <p>Resumen final</p> })
    const user = userEvent.setup()

    expect(screen.queryByText('Resumen final')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    expect(screen.getByText('Resumen final')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
