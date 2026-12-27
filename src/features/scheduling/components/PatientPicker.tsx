import { useState } from 'react'
import { AlertLevelBadge, usePatientLookup, type PatientOption } from '../../../shared/patients'
import { Button, FormField, IconInput } from '../../../shared/ui'

interface PatientPickerProps {
  patient: PatientOption | null
  onChange: (patient: PatientOption | null) => void
  error?: string
}

/** Elige al paciente: busca por nombre, código o titular y deja ver quién es el tutor. */
export function PatientPicker({ patient, onChange, error }: PatientPickerProps) {
  const [search, setSearch] = useState('')
  const lookup = usePatientLookup(search)

  return (
    <FormField label="Paciente" error={error}>
      {(control) =>
        patient ? (
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm">
            <span className="flex flex-col">
              <span className="flex items-center gap-gutter-xs font-title text-title-md text-on-surface">
                {patient.name} <AlertLevelBadge level={patient.alert_level} />
              </span>
              <span className="font-body text-body-md text-on-surface-variant">Tutor: {patient.primary_owner?.full_name ?? 'sin titular'}</span>
            </span>
            <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
              Cambiar
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-xs">
            <IconInput {...control} icon="search" type="search" placeholder="Busca por nombre, código o titular" value={search} onChange={(event) => setSearch(event.target.value)} />
            {search.trim().length >= 2 && (lookup.data ?? []).length === 0 && !lookup.isFetching && (
              <p className="font-body text-body-md text-on-surface-variant">No se encontró ningún paciente activo. Regístralo primero en Pacientes.</p>
            )}
            {(lookup.data ?? []).length > 0 && (
              <ul className="flex flex-col divide-y divide-outline-variant rounded-md border border-outline-variant">
                {(lookup.data ?? []).map((option) => (
                  <li key={option.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(option)
                        setSearch('')
                      }}
                      className="flex w-full flex-col items-start px-gutter-md py-gutter-sm text-left hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <span className="font-title text-title-md text-on-surface">{option.name}</span>
                      <span className="font-body text-body-md text-on-surface-variant">
                        {option.code} · Tutor: {option.primary_owner?.full_name ?? 'sin titular'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      }
    </FormField>
  )
}
