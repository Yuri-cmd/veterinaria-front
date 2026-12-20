import { Input } from '../atoms'

export interface QuantityValue {
  value: number | null
  unit: string
}

export interface QuantityInputProps {
  id?: string
  label?: string
  value: QuantityValue
  units: readonly string[]
  onChange: (next: QuantityValue) => void
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

/**
 * Molécula: valor numérico con unidad obligatoria (§11).
 * Un valor clínico nunca es un número suelto: siempre viaja con su unidad.
 */
export function QuantityInput({
  id,
  label = 'Cantidad',
  value,
  units,
  onChange,
  ...aria
}: QuantityInputProps) {
  return (
    <div role="group" aria-label={label} className="flex gap-2">
      <Input
        id={id}
        aria-label={label}
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        className="w-32"
        value={value.value ?? ''}
        onChange={(event) => {
          const raw = event.target.value
          onChange({ value: raw === '' ? null : Number(raw), unit: value.unit })
        }}
        {...aria}
      />
      <select
        aria-label={`${label}: unidad`}
        className="rounded-base border border-outline-variant bg-surface-container-lowest px-2 py-2 font-body text-body-md"
        value={value.unit}
        onChange={(event) => onChange({ value: value.value, unit: event.target.value })}
      >
        {units.map((unit) => (
          <option key={unit} value={unit}>
            {unit}
          </option>
        ))}
      </select>
    </div>
  )
}
