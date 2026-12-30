/** Hoy en la clínica (America/Lima), como AAAA-MM-DD. */
export const todayInClinic = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })

export const showDate = (iso: string) => iso.split('-').reverse().join('/')

export const showMoment = (iso: string) => new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' })
