import { useEffect, useRef, useState } from 'react'
import { getEcho } from './echo'

/**
 * Escucha un evento de un canal privado. Devuelve si la conexión está viva para que la pantalla afloje su sondeo.
 * Sin Reverb configurado (o sin canal) no hace nada y devuelve false.
 */
export function useRealtimeEvent(channel: string | null, event: string, onEvent: () => void): boolean {
  const handler = useRef(onEvent)
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    handler.current = onEvent
  })

  useEffect(() => {
    const echo = getEcho()
    if (!echo || !channel) return undefined

    const subscription = echo.private(channel).listen(`.${event}`, () => handler.current())
    const pusher = echo.connector.pusher
    const sync = () => setConnected(pusher.connection.state === 'connected')
    pusher.connection.bind('state_change', sync)
    sync()

    return () => {
      pusher.connection.unbind('state_change', sync)
      subscription.stopListening(`.${event}`)
      echo.leave(channel)
      setConnected(false)
    }
  }, [channel, event])

  return connected
}
