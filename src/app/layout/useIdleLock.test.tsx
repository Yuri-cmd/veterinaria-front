import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useIdleLock } from './useIdleLock'

const MINUTE = 60_000

describe('useIdleLock', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  function setup(options: Partial<Parameters<typeof useIdleLock>[0]> = {}) {
    const onIdle = vi.fn()
    const onActive = vi.fn()
    const hook = renderHook(() => useIdleLock({ minutes: 10, enabled: true, onIdle, onActive, ...options }))

    return { onIdle, onActive, ...hook }
  }

  it('bloquea al cumplirse el plazo sin actividad', () => {
    const { onIdle } = setup()

    vi.advanceTimersByTime(9 * MINUTE)
    expect(onIdle).not.toHaveBeenCalled()

    vi.advanceTimersByTime(MINUTE + 10_000)
    expect(onIdle).toHaveBeenCalledTimes(1)
  })

  it('la actividad reinicia el plazo', () => {
    const { onIdle } = setup()

    vi.advanceTimersByTime(8 * MINUTE)
    window.dispatchEvent(new Event('keydown'))
    vi.advanceTimersByTime(8 * MINUTE)

    expect(onIdle).not.toHaveBeenCalled()

    vi.advanceTimersByTime(3 * MINUTE)
    expect(onIdle).toHaveBeenCalledTimes(1)
  })

  it('avisa al servidor de la actividad como mucho una vez por tercio del plazo', () => {
    const { onActive } = setup()

    window.dispatchEvent(new Event('pointermove'))
    window.dispatchEvent(new Event('pointermove'))
    expect(onActive).not.toHaveBeenCalled()

    vi.advanceTimersByTime(4 * MINUTE)
    window.dispatchEvent(new Event('pointermove'))
    window.dispatchEvent(new Event('keydown'))

    expect(onActive).toHaveBeenCalledTimes(1)
  })

  it('con 0 minutos no bloquea nunca', () => {
    const { onIdle } = setup({ minutes: 0 })

    vi.advanceTimersByTime(600 * MINUTE)

    expect(onIdle).not.toHaveBeenCalled()
  })

  it('desactivado (por ejemplo ya bloqueada) no cuenta el tiempo', () => {
    const { onIdle } = setup({ enabled: false })

    vi.advanceTimersByTime(60 * MINUTE)

    expect(onIdle).not.toHaveBeenCalled()
  })

  it('al desmontar deja de escuchar', () => {
    const { onIdle, unmount } = setup()

    unmount()
    vi.advanceTimersByTime(60 * MINUTE)

    expect(onIdle).not.toHaveBeenCalled()
  })
})
