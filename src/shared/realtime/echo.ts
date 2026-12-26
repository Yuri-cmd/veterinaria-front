import Echo from 'laravel-echo'
import Pusher, { type ChannelAuthorizationCallback } from 'pusher-js'

type AuthData = Parameters<ChannelAuthorizationCallback>[1]

/**
 * Conexión de tiempo real con Laravel Reverb. Es opcional: sin las variables `VITE_REVERB_*` no se conecta y cada
 * pantalla sigue refrescándose por sondeo, así que nada depende de que el servidor de tiempo real esté encendido.
 */
let echo: Echo<'reverb'> | null | undefined

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

export function getEcho(): Echo<'reverb'> | null {
  if (echo !== undefined) return echo
  const key = import.meta.env.VITE_REVERB_APP_KEY as string | undefined
  if (!key) {
    echo = null
    return echo
  }
  const scheme = (import.meta.env.VITE_REVERB_SCHEME as string | undefined) ?? 'https'
  ;(window as unknown as { Pusher: typeof Pusher }).Pusher = Pusher
  echo = new Echo({
    broadcaster: 'reverb',
    key,
    wsHost: (import.meta.env.VITE_REVERB_HOST as string | undefined) ?? window.location.hostname,
    wsPort: Number(import.meta.env.VITE_REVERB_PORT ?? 80),
    wssPort: Number(import.meta.env.VITE_REVERB_PORT ?? 443),
    forceTLS: scheme === 'https',
    enabledTransports: ['ws', 'wss'],
    // Los canales privados se autorizan con la misma sesión (cookie) de la SPA.
    authEndpoint: '/api/v1/broadcasting/auth',
    auth: { headers: { Accept: 'application/json' } },
    authorizer: (channel: { name: string }) => ({
      authorize: (socketId: string, callback: ChannelAuthorizationCallback) => {
        const csrf = readCookie('XSRF-TOKEN')
        fetch('/api/v1/broadcasting/auth', {
          method: 'POST',
          credentials: 'include',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(csrf ? { 'X-XSRF-TOKEN': csrf } : {}) },
          body: JSON.stringify({ socket_id: socketId, channel_name: channel.name }),
        })
          .then(async (response) => {
            if (!response.ok) throw new Error(`auth ${response.status}`)
            callback(null, (await response.json()) as AuthData)
          })
          .catch((error: Error) => callback(error, null))
      },
    }),
  })
  return echo
}

/** Cierra la conexión (al cerrar sesión): el siguiente uso la abre de nuevo con la sesión vigente. */
export function disconnectEcho(): void {
  echo?.disconnect()
  echo = undefined
}
