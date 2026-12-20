import { useId } from 'react'
import { Icon } from '../atoms/Icon'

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
      <div className="relative">
        <Icon name="location_on" className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[18px] text-on-primary-container" />
        <select
          id={selectId}
          value={activeId ?? ''}
          onChange={(event) => onChange(event.target.value)}
          className="min-h-[40px] w-full appearance-none rounded-base border border-primary-container bg-primary-container py-gutter-xs pl-8 pr-8 font-label text-label-lg text-on-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-primary"
        >
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id} className="bg-surface-container-lowest text-on-surface">
              {branch.name}
            </option>
          ))}
        </select>
        <Icon name="expand_more" className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[20px] text-on-primary-container" />
      </div>
    </div>
  )
}
