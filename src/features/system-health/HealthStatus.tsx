import { Badge, Spinner } from '../../shared/ui'
import { useHealth } from './useHealth'

const labels = { database: 'Base de datos', cache: 'Caché', storage: 'Almacenamiento' } as const

/** Muestra el estado de las dependencias del backend usando los tipos generados desde OpenAPI. */
export function HealthStatus() {
  const { data, isPending, isError } = useHealth()

  if (isPending) {
    return <Spinner label="Consultando el estado del backend" />
  }
  if (isError) {
    return <Badge tone="danger">Backend sin conexión</Badge>
  }

  return (
    <section aria-label="Estado del backend" className="flex flex-col gap-2">
      <Badge tone={data.status === 'ok' ? 'success' : 'warning'}>
        {data.status === 'ok' ? 'Backend operativo' : 'Backend degradado'}
      </Badge>
      <ul className="flex flex-wrap gap-2">
        {(Object.keys(labels) as Array<keyof typeof labels>).map((key) => (
          <li key={key} className="flex items-center gap-1 text-sm text-on-surface-variant">
            {labels[key]}
            <Badge tone={data.checks[key].status === 'ok' ? 'success' : 'danger'}>
              {data.checks[key].status === 'ok' ? 'ok' : 'falla'}
            </Badge>
          </li>
        ))}
      </ul>
    </section>
  )
}