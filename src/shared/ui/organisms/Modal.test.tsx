import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Modal } from './Modal'

describe('Modal', () => {
  it('se muestra como diálogo con nombre, enfoca el primer control y bloquea el desplazamiento', () => {
    render(
      <Modal label="Nuevo cliente" onClose={() => undefined}>
        <input aria-label="Nombre" />
        <button type="button">Guardar</button>
      </Modal>,
    )

    expect(screen.getByRole('dialog', { name: 'Nuevo cliente' })).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByLabelText('Nombre')).toHaveFocus()
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('Escape la cierra, pero pulsar fuera no (para no perder lo escrito)', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(
      <Modal label="Ficha" onClose={onClose}>
        <button type="button">Cerrar</button>
      </Modal>,
    )

    await user.click(document.body)
    expect(onClose).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('Tab no saca el foco de la ventana', async () => {
    const user = userEvent.setup()
    render(
      <>
        <button type="button">Fuera</button>
        <Modal label="Ficha" onClose={() => undefined}>
          <button type="button">Primero</button>
          <button type="button">Último</button>
        </Modal>
      </>,
    )

    expect(screen.getByRole('button', { name: 'Primero' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Último' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Primero' })).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Último' })).toHaveFocus()
  })

  it('al cerrarse devuelve el desplazamiento y el foco a quien la abrió', () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    const { unmount } = render(
      <Modal label="Ficha" onClose={() => undefined}>
        <button type="button">Dentro</button>
      </Modal>,
    )
    unmount()

    expect(document.body.style.overflow).toBe('')
    expect(opener).toHaveFocus()
    opener.remove()
  })
})
