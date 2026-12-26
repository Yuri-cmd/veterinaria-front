import { useQueryClient } from '@tanstack/react-query'
import { useSession } from '../../shared/auth'
import { useActiveBranch } from '../../shared/branch'
import { useRealtimeEvent } from '../../shared/realtime'
import { admissionKey } from './api'

/**
 * Escucha los avisos de la cola de la sede activa. El aviso no trae datos: solo hace que la pantalla vuelva a pedir
 * la cola a la API (que valida permisos y sede), en línea con "los eventos invalidan queries, no editan la caché".
 * Devuelve si el tiempo real está conectado.
 */
export function useQueueRealtime(): boolean {
  const session = useSession().data
  const { active } = useActiveBranch()
  const client = useQueryClient()
  const channel = session?.organization && active ? `admission.queue.${session.organization.id}.${active.id}` : null

  return useRealtimeEvent(channel, 'queue.changed', () => {
    void client.invalidateQueries({ queryKey: admissionKey })
  })
}
