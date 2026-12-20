/**
 * Destino tras iniciar sesión. Solo se aceptan rutas internas: un `?next=` hacia otro sitio
 * (`//otro.com`, `https://...`) se ignora para evitar redirecciones abiertas.
 */
export function safeRedirect(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\') || next.startsWith('/login')) {
    return '/'
  }
  return next
}
