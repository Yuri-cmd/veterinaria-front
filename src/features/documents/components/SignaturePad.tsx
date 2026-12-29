import { useRef } from 'react'
import { Button } from '../../../shared/ui'

/** Lienzo para firmar con el dedo, un lápiz o el mouse. Entrega la imagen en PNG; vacío si se borra. */
export function SignaturePad({ onChange }: { onChange: (image: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)

  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const scale = box.width === 0 ? 1 : event.currentTarget.width / box.width

    return [(event.clientX - box.left) * scale, (event.clientY - box.top) * scale] as const
  }

  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const context = event.currentTarget.getContext('2d')
    if (!context) return
    drawing.current = true
    event.currentTarget.setPointerCapture?.(event.pointerId)
    context.lineWidth = 2.5
    context.lineCap = 'round'
    context.strokeStyle = '#111'
    context.beginPath()
    context.moveTo(...point(event))
  }

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const context = drawing.current ? event.currentTarget.getContext('2d') : null
    if (!context) return
    context.lineTo(...point(event))
    context.stroke()
  }

  const finish = () => {
    if (!drawing.current) return
    drawing.current = false
    onChange(canvas.current?.toDataURL('image/png') ?? '')
  }

  const clear = () => {
    const element = canvas.current
    element?.getContext('2d')?.clearRect(0, 0, element.width, element.height)
    onChange('')
  }

  return (
    <div className="flex flex-col gap-gutter-xs">
      <canvas
        ref={canvas}
        width={600}
        height={180}
        aria-label="Espacio para firmar"
        className="w-full touch-none rounded-lg border border-outline-variant bg-white"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
      />
      <Button variant="secondary" size="sm" onClick={clear} className="self-start">
        Borrar firma
      </Button>
    </div>
  )
}
