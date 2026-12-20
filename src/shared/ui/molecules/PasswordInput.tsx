import { useState } from 'react'
import { Icon } from '../atoms/Icon'
import type { InputProps } from '../atoms/Input'
import { IconInput } from './IconInput'

/** Molécula: campo de contraseña con botón para mostrarla u ocultarla. */
export function PasswordInput(props: InputProps) {
  const [visible, setVisible] = useState(false)

  return (
    <IconInput
      icon="lock"
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="absolute right-1 inline-flex size-9 items-center justify-center rounded-sm text-on-surface-variant transition-colors duration-120 ease-out hover:bg-surface-container hover:text-on-surface focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Icon name={visible ? 'visibility_off' : 'visibility'} className="text-[20px]" />
        </button>
      }
    />
  )
}
