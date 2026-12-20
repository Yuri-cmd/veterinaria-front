import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from '../api'
import { TWO_BRANCHES, makeSession } from '../../test/session'
import { chooseActiveBranch, clearActiveBranch, getActiveBranchId, reconcileActiveBranch } from './activeBranch'

const session = makeSession({ branches: TWO_BRANCHES, active_branch_id: 'B-CENTRAL' })

describe('sede activa', () => {
  beforeEach(() => {
    localStorage.clear()
    clearActiveBranch()
  })

  it('usa la sede que sugiere el servidor cuando no hay ninguna recordada', () => {
    reconcileActiveBranch({ ...session, active_branch_id: 'B-NORTE' })

    expect(getActiveBranchId()).toBe('B-NORTE')
  })

  it('sin sugerencia del servidor toma la primera sede', () => {
    reconcileActiveBranch({ ...session, active_branch_id: null })

    expect(getActiveBranchId()).toBe('B-CENTRAL')
  })

  it('recuerda la sede elegida por usuario y la recupera al volver a abrir la sesión', () => {
    reconcileActiveBranch(session)
    expect(chooseActiveBranch(session, 'B-NORTE')).toBe(true)

    clearActiveBranch()
    reconcileActiveBranch(session)

    expect(getActiveBranchId()).toBe('B-NORTE')
  })

  it('no aplica la sede recordada de otro usuario', () => {
    chooseActiveBranch(session, 'B-NORTE')
    clearActiveBranch()

    reconcileActiveBranch({ ...session, id: 'OTRO-USUARIO' })

    expect(getActiveBranchId()).toBe('B-CENTRAL')
  })

  it('descarta una sede recordada que ya no está permitida', () => {
    chooseActiveBranch(session, 'B-NORTE')
    clearActiveBranch()

    reconcileActiveBranch({ ...session, branches: [TWO_BRANCHES[0]!] })

    expect(getActiveBranchId()).toBe('B-CENTRAL')
  })

  it('no permite elegir una sede que no está entre las del usuario', () => {
    reconcileActiveBranch(session)

    expect(chooseActiveBranch(session, 'B-AJENA')).toBe(false)
    expect(getActiveBranchId()).toBe('B-CENTRAL')
  })

  it('el personal de plataforma, sin sedes, no tiene sede activa', () => {
    reconcileActiveBranch({ ...session, branches: [], active_branch_id: null })

    expect(getActiveBranchId()).toBeNull()
  })

  it('se vacía al cerrar sesión', () => {
    reconcileActiveBranch(session)
    clearActiveBranch()

    expect(getActiveBranchId()).toBeNull()
  })
})

describe('cabecera X-Branch-Id', () => {
  afterEach(() => vi.unstubAllGlobals())

  function lastHeaders(fetchMock: ReturnType<typeof vi.fn>): Record<string, string> {
    return (fetchMock.mock.calls.at(-1)?.[1] as RequestInit).headers as Record<string, string>
  }

  it('se envía en las peticiones de datos y no en las de sesión', async () => {
    clearActiveBranch()
    reconcileActiveBranch(session)
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await apiFetch('/branches')
    expect(lastHeaders(fetchMock)['X-Branch-Id']).toBe('B-CENTRAL')

    await apiFetch('/auth/me')
    expect(lastHeaders(fetchMock)['X-Branch-Id']).toBeUndefined()
  })

  it('no se envía si no hay sede activa', async () => {
    clearActiveBranch()
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await apiFetch('/branches')

    expect(lastHeaders(fetchMock)['X-Branch-Id']).toBeUndefined()
  })
})
