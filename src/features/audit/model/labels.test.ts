import { describe, expect, it } from 'vitest'
import { actionLabel, changesOf, fieldLabel, formatField, entityLabel, eventDetail, eventLabel, formatValue, formatWhen, severityTone } from './labels'

describe('etiquetas de auditoría', () => {
  it('traduce acciones y tipos conocidos y deja visibles los desconocidos', () => {
    expect(actionLabel('role.attached')).toBe('Asignó rol')
    expect(actionLabel('algo.nuevo')).toBe('algo.nuevo')
    expect(eventLabel('login_failed')).toBe('Intento fallido de inicio de sesión')
    expect(eventLabel('otro')).toBe('otro')
  })

  it('muestra el tipo de entidad sin su espacio de nombres', () => {
    expect(entityLabel('App\\Models\\User')).toBe('Usuario')
    expect(entityLabel('App\\Modules\\Organization\\Models\\Branch')).toBe('Sede')
    expect(entityLabel('App\\Models\\Cosa')).toBe('Cosa')
    expect(entityLabel(null)).toBe('—')
  })

  it('mapea severidad a tono', () => {
    expect(severityTone('critical')).toBe('danger')
    expect(severityTone('warning')).toBe('warning')
    expect(severityTone('info')).toBe('neutral')
  })

  it('formatea la hora en la zona de la organización', () => {
    // 14:30 UTC son las 09:30 en Lima (UTC-5), sin importar la zona del navegador.
    expect(formatWhen('2026-12-20T14:30:15.000000Z', 'America/Lima')).toBe('20/12/2026, 09:30:15')
  })

  it('formatea valores', () => {
    expect(formatValue(null)).toBe('—')
    expect(formatValue(true)).toBe('Sí')
    expect(formatValue(['a', 'b'])).toBe('a, b')
    expect(formatValue({ x: 1 })).toBe('{"x":1}')
  })

  it('compara antes y después, o solo después en un alta', () => {
    expect(changesOf({ old_values: { name: 'A' }, new_values: { name: 'B', code: 'X' } })).toEqual([
      { field: 'name', before: 'A', after: 'B' },
      { field: 'code', before: null, after: 'X' },
    ])
    expect(changesOf({ old_values: null, new_values: null })).toEqual([])
  })

  it('oculta identificadores técnicos y traduce los campos conocidos', () => {
    const changes = changesOf({ old_values: null, new_values: { id: 'X', organization_id: 'Y', email: 'a@b.pe', otro: 1 } })

    expect(changes.map((change) => change.field)).toEqual(['email', 'otro'])
    expect(fieldLabel('email')).toBe('Correo')
    expect(fieldLabel('otro')).toBe('otro')
  })

  it('traduce roles y estado, y deja los demás valores', () => {
    expect(formatField('roles', ['auditor', 'receptionist'])).toBe('Auditoría, Recepción')
    expect(formatField('role', 'lab_technician')).toBe('Laboratorio')
    expect(formatField('status', 'suspended')).toBe('Suspendido')
    expect(formatField('status', 'raro')).toBe('raro')
    expect(formatField('name', 'Rosa')).toBe('Rosa')
  })

  it('describe los eventos de seguridad sin exponer datos personales', () => {
    expect(eventDetail({ type: 'login_locked', metadata: { seconds_remaining: 120, email_hash: 'abc' } })).toBe('Bloqueada durante 2 min')
    expect(eventDetail({ type: 'role_changed', metadata: { change: 'attached', roles: ['auditor'] } })).toBe('Asignó: Auditoría')
    expect(eventDetail({ type: 'login_failed', metadata: { email_hash: 'abc' } })).toBe('')
  })
})
