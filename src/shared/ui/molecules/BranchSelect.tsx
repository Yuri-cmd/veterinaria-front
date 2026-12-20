import { useId } from 'react'
import { Icon } from '../atoms/Icon'
import { Select } from './Select'

export interface BranchOption {
  id: string
  name: string
}

export interface BranchSelectProps {
  branches: readonly BranchOption[]
  activeId: string | null
  onChange: (branchId: string) => void
}

/**
 * Molécula: sede activa, para la barra lateral (sobre fondo `primary`).
 * Con una sola sede muestra su nombre sin selector; sin sedes (personal de plataforma) no muestra nada.
 */
export function BranchSelect({ branches, activeId, onChange }: BranchSelectProps) {
  const selectId = useId()

  if (branches.length === 0) {
    return null
  }

  if (branches.length === 1) {
    return (
      <p className="flex items-center gap-gutter-xs font-label text-label-md text-on-primary-container">
        <Icon name="location_on" className="text-[16px]" />
        <span className="sr-only">Sede activa: </span>
        {branches[0]!.name}
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-gutter-xs">
      <label htmlFor={selectId} className="font-label text-label-md text-on-primary-container">
        Sede activa
      </label>
      <Select
        id={selectId}
        tone="on-primary"
        icon="location_on"
        value={activeId ?? ''}
        onChange={onChange}
        options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
      />
    </div>
  )
}
