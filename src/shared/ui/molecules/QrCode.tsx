import QRCode from 'qrcode'
import { useEffect, useState } from 'react'

export interface QrCodeProps {
  value: string
  label: string
  /** Lado en píxeles; por defecto 192. */
  size?: number
}

/** Muestra un QR generado aquí mismo: el secreto no se envía a ningún servicio externo. */
export function QrCode({ value, label, size = 192 }: QrCodeProps) {
  const [source, setSource] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    QRCode.toString(value, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })
      .then((svg) => {
        if (!cancelled) {
          setSource(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSource(null)
        }
      })

    return () => {
      cancelled = true
    }
  }, [value])

  if (!source) {
    return <div role="img" aria-label={label} style={{ width: size, height: size }} className="animate-pulse rounded-base bg-surface-container" />
  }

  return <img src={source} alt={label} width={size} height={size} className="rounded-base border border-outline-variant bg-white p-gutter-xs" />
}
