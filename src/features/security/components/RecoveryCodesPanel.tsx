import { useState } from 'react'
import { Alert, Button, CheckboxField } from '../../../shared/ui'

export interface RecoveryCodesPanelProps {
  codes: string[]
  onDone: () => void
}

/** Códigos de recuperación: se muestran una sola vez, así que no se puede continuar sin confirmar que se guardaron. */
export function RecoveryCodesPanel({ codes, onDone }: RecoveryCodesPanelProps) {
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const text = codes.join('\n')

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  const download = () => {
    const url = URL.createObjectURL(new Blob([`Códigos de recuperación VMS\n\n${text}\n`], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'codigos-de-recuperacion-vms.txt'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section aria-labelledby="codigos-titulo" className="flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-gutter-xs">
        <h2 id="codigos-titulo" className="font-title text-title-lg text-on-surface">
          Guarda tus códigos de recuperación
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Si pierdes tu teléfono, cada código te deja entrar una sola vez. No volveremos a mostrarlos.
        </p>
      </div>

      <ul className="grid grid-cols-2 gap-gutter-sm rounded-base bg-surface-container-low p-gutter-md font-mono text-mono-md text-on-surface tabular-nums">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-gutter-sm">
        <Button variant="secondary" onClick={copy}>
          {copied ? 'Copiados' : 'Copiar'}
        </Button>
        <Button variant="secondary" onClick={download}>
          Descargar
        </Button>
      </div>
      {copied ? <Alert tone="info">Códigos copiados al portapapeles.</Alert> : null}

      <CheckboxField label="Ya guardé mis códigos en un lugar seguro" checked={saved} onChange={(event) => setSaved(event.target.checked)} />
      <Button disabled={!saved} onClick={onDone} className="self-start">
        Listo
      </Button>
    </section>
  )
}
