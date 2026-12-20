import { describe, expect, it } from 'vitest'
import { safeRedirect } from './safeRedirect'

describe('safeRedirect', () => {
  it('acepta rutas internas con su consulta', () => {
    expect(safeRedirect('/agenda?dia=2026-12-20')).toBe('/agenda?dia=2026-12-20')
  })

  it.each([null, '', 'agenda', '//otro-sitio.com', 'https://otro-sitio.com', '/\\otro-sitio.com', '/login?next=/'])(
    'cae a la raíz con %s',
    (valor) => {
      expect(safeRedirect(valor)).toBe('/')
    },
  )
})
