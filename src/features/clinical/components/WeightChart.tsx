interface WeightPoint {
  id: string
  measured_at: string
  weight_kg: number
}

const W = 320
const H = 120
const PAD = { left: 36, right: 8, top: 10, bottom: 22 }

/** Curva de peso en SVG, sin dependencias. Con un solo pesaje muestra el punto; sin pesajes, un aviso. */
export function WeightChart({ points }: { points: WeightPoint[] }) {
  if (points.length === 0) return <p className="font-body text-body-md text-on-surface-variant">Sin pesajes registrados.</p>

  const times = points.map((point) => new Date(point.measured_at).getTime())
  const weights = points.map((point) => point.weight_kg)
  const minX = Math.min(...times)
  const spanX = Math.max(Math.max(...times) - minX, 1)
  const minY = Math.min(...weights)
  const spanY = Math.max(Math.max(...weights) - minY, 0.5)
  const x = (time: number) => PAD.left + (points.length === 1 ? (W - PAD.left - PAD.right) / 2 : ((time - minX) / spanX) * (W - PAD.left - PAD.right))
  const y = (weight: number) => PAD.top + (1 - (weight - minY) / spanY) * (H - PAD.top - PAD.bottom)
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(times[index]!).toFixed(1)},${y(point.weight_kg).toFixed(1)}`).join(' ')
  const last = points[points.length - 1]!
  const dateLabel = (iso: string) => new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })

  return (
    <figure className="flex flex-col gap-gutter-xs">
      <svg role="img" aria-label={`Curva de peso: ${points.length} pesajes, el último de ${last.weight_kg} kg`} viewBox={`0 0 ${W} ${H}`} className="w-full max-w-md">
        <line x1={PAD.left} x2={W - PAD.right} y1={H - PAD.bottom} y2={H - PAD.bottom} className="stroke-outline-variant" />
        <text x={PAD.left - 4} y={y(minY) + 4} textAnchor="end" className="fill-on-surface-variant text-[10px]">
          {minY}
        </text>
        <text x={PAD.left - 4} y={y(minY + spanY) + 4} textAnchor="end" className="fill-on-surface-variant text-[10px]">
          {Number((minY + spanY).toFixed(1))}
        </text>
        <text x={PAD.left} y={H - 6} className="fill-on-surface-variant text-[10px]">
          {dateLabel(points[0]!.measured_at)}
        </text>
        <text x={W - PAD.right} y={H - 6} textAnchor="end" className="fill-on-surface-variant text-[10px]">
          {dateLabel(last.measured_at)}
        </text>
        {points.length > 1 && <path d={line} fill="none" className="stroke-primary" strokeWidth={2} />}
        {points.map((point, index) => (
          <circle key={point.id} cx={x(times[index]!)} cy={y(point.weight_kg)} r={3} className="fill-primary">
            <title>{`${point.weight_kg} kg · ${dateLabel(point.measured_at)}`}</title>
          </circle>
        ))}
      </svg>
      <figcaption className="font-body text-body-md text-on-surface-variant">Último peso: {last.weight_kg} kg</figcaption>
    </figure>
  )
}
