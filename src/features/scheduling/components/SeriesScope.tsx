import { SegmentedControl } from '../../../shared/ui'
import type { Appointment } from '../api'
import { followingCount, type SeriesScopeValue } from '../series'

interface SeriesScopeProps {
  appointment: Appointment
  value: SeriesScopeValue
  onChange: (value: SeriesScopeValue) => void
}

/** Molécula local: en una cita de serie, deja elegir si el cambio es solo para esta o también para las siguientes. */
export function SeriesScope({ appointment, value, onChange }: SeriesScopeProps) {
  const after = followingCount(appointment)
  if (after === 0) return null

  return (
    <div className="flex flex-col gap-gutter-xs">
      <SegmentedControl
        label="A qué citas aplica el cambio"
        value={value}
        onChange={(next) => onChange(next as SeriesScopeValue)}
        options={[
          { value: 'one', label: 'Solo esta cita' },
          { value: 'following', label: `Esta y las ${after} siguientes` },
        ]}
      />
      {value === 'following' && (
        <p className="font-body text-body-md text-on-surface-variant">Se cambian todas juntas: si alguna no se puede, no se cambia ninguna.</p>
      )}
    </div>
  )
}
