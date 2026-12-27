import { expect, test, type Page } from '@playwright/test'

function randomWord(): string {
  return Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('').replace(/^./, (letter) => letter.toUpperCase())
}

function randomDni(): string {
  return String(Math.floor(10_000_000 + Math.random() * 89_999_999))
}

/** Un día hábil de martes a jueves, a una semana o más, para no chocar con feriados ni con el cierre de hoy. */
function nextWorkday(): string {
  const date = new Date()
  date.setDate(date.getDate() + 7)
  while (![2, 3, 4].includes(date.getDay())) date.setDate(date.getDate() + 1)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

async function createPatient(page: Page, pet: string, owner: string, dni: string) {
  await page.getByRole('link', { name: 'Pacientes' }).click()
  await page.getByRole('button', { name: 'Nuevo paciente' }).click()
  await page.getByLabel('Nombre', { exact: true }).fill(pet)
  await page.getByRole('combobox', { name: 'Especie' }).click()
  await page.getByRole('option', { name: 'Perro' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('radio', { name: 'Solo el año' }).click()
  await page.getByLabel('Año de nacimiento').fill('2021')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByLabel('Titular').fill(owner)
  await page.getByRole('button', { name: 'Registrar al titular ahora' }).click()
  await page.getByLabel('Número de documento').fill(dni)
  await page.getByLabel('Teléfono (opcional)').fill(`9${dni}`)
  await page.getByRole('button', { name: 'Registrar y usar como titular' }).click()
  await page.getByRole('button', { name: 'Registrar paciente' }).click()
  await expect(page.getByRole('region', { name: `Detalle de ${pet}` })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar detalle' }).click()
}

// Escribe datos: crea un paciente, una serie de citas y una solicitud en lista de espera con nombres al azar.
test('recepción agenda controles periódicos y pasa a alguien de la lista de espera a una cita', async ({ page }) => {
  const pet = randomWord()
  const owner = `${randomWord()} ${randomWord()}`
  const day = nextWorkday()

  await page.goto('/login')
  await page.getByLabel('Correo').fill('recepcion@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()
  await createPatient(page, pet, owner, randomDni())

  // Recurrencia: 3 controles semanales a la misma hora.
  await page.getByRole('link', { name: 'Agenda y citas' }).click()
  await page.getByRole('main').getByRole('button', { name: 'Nueva cita' }).click()
  const form = page.getByRole('dialog', { name: 'Nueva cita' })
  await form.getByPlaceholder(/Busca por nombre/).fill(pet)
  await form.getByRole('button', { name: new RegExp(pet) }).click()
  await form.getByRole('combobox', { name: /Servicio/ }).click()
  await page.getByRole('option', { name: /Consulta general/ }).click()
  await form.getByLabel('Día').fill(day)
  await form.getByRole('button', { name: '10:00' }).click()
  await form.getByRole('combobox', { name: /Repetir/ }).click()
  await page.getByRole('option', { name: 'Cada semana' }).click()
  await form.getByLabel('Cuántas citas en total').fill('3')
  await expect(form.getByText(/Se agendarán 3 citas a la misma hora/)).toBeVisible()
  await form.getByRole('button', { name: 'Agendar cita' }).click()

  const detail = page.getByRole('dialog', { name: `Cita de ${pet}` })
  await expect(detail.getByText('Control periódico: cita 1 de 3')).toBeVisible()
  await detail.getByRole('button', { name: 'Cerrar' }).click()
  await expect(detail).toBeHidden()

  // Las otras dos citas están en las semanas siguientes.
  await page.getByRole('radio', { name: 'Semana' }).check()
  await page.getByRole('button', { name: 'Semana siguiente' }).click()
  await expect(page.getByRole('button', { name: new RegExp(`Cita de ${pet} a las 10:00`) })).toBeVisible()
  await page.getByRole('button', { name: 'Semana siguiente' }).click()
  await expect(page.getByRole('button', { name: new RegExp(`Cita de ${pet} a las 10:00`) })).toBeVisible()

  // Lista de espera: se agrega, aparece con su preferencia y se agenda en un horario libre del mismo día.
  await page.getByRole('button', { name: 'Lista de espera' }).click()
  const panel = page.getByRole('dialog', { name: 'Lista de espera' })
  await panel.getByRole('button', { name: 'Agregar a la lista' }).click()
  const add = panel.getByRole('form', { name: 'Agregar a la lista de espera' })
  await add.getByPlaceholder(/Busca por nombre/).fill(pet)
  await add.getByRole('button', { name: new RegExp(pet) }).click()
  await add.getByRole('combobox', { name: /Servicio/ }).click()
  await page.getByRole('option', { name: 'Consulta general' }).click()
  await add.getByLabel('Le sirve desde').fill(day)
  await add.getByRole('button', { name: 'Agregar a la lista' }).click()
  await expect(panel.getByText(pet, { exact: true })).toBeVisible()
  await expect(panel.getByText(`Tutor: ${owner}`, { exact: false })).toBeVisible()

  await panel.getByRole('button', { name: `Agendar a ${pet}` }).click()
  const book = panel.getByRole('form', { name: `Agendar a ${pet}` })
  await book.getByLabel('Día').fill(day)
  await book.getByRole('button', { name: '15:00' }).click()
  await book.getByRole('button', { name: 'Agendar cita' }).click()

  // La lista queda vacía y la agenda salta a ese día, con la cita nueva.
  await expect(panel).toBeHidden()
  await expect(page.getByRole('button', { name: new RegExp(`Cita de ${pet} a las 15:00`) })).toBeVisible()
  await page.getByRole('button', { name: 'Lista de espera' }).click()
  await expect(page.getByRole('dialog', { name: 'Lista de espera' }).getByText('No hay nadie en la lista de espera.')).toBeVisible()
})
