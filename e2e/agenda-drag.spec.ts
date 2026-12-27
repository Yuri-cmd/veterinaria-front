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

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00`)
  date.setDate(date.getDate() + days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

// Escribe datos: crea un paciente y una cita con nombres al azar, y la reprograma arrastrándola al día siguiente.
test('recepción arrastra una cita a otro día de la semana y la reprograma', async ({ page }) => {
  const pet = randomWord()
  const owner = `${randomWord()} ${randomWord()}`
  const day = nextWorkday()
  const target = addDays(day, 1)

  await page.goto('/login')
  await page.getByLabel('Correo').fill('recepcion@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()
  await createPatient(page, pet, owner, randomDni())

  await page.getByRole('link', { name: 'Agenda y citas' }).click()
  await page.getByRole('main').getByRole('button', { name: 'Nueva cita' }).click()
  const form = page.getByRole('dialog', { name: 'Nueva cita' })
  await form.getByPlaceholder(/Busca por nombre/).fill(pet)
  await form.getByRole('button', { name: new RegExp(pet) }).click()
  await form.getByRole('combobox', { name: /Servicio/ }).click()
  await page.getByRole('option', { name: /Consulta general/ }).click()
  await form.getByLabel('Día').fill(day)
  await form.getByRole('button', { name: '10:00' }).click()
  await form.getByRole('button', { name: 'Agendar cita' }).click()
  await page.getByRole('dialog', { name: `Cita de ${pet}` }).getByRole('button', { name: 'Cerrar' }).click()

  // La semana de esa cita: la cita está en su día y el día siguiente está vacío.
  await page.getByRole('radio', { name: 'Semana' }).check()
  const from = page.locator(`section[data-day="${day}"]`)
  const to = page.locator(`section[data-day="${target}"]`)
  const card = from.getByRole('button', { name: new RegExp(`Cita de ${pet} a las 10:00`) })
  await expect(card).toBeVisible()
  await expect(page.getByText(/arrastra la cita al día que quieras/)).toBeVisible()

  // Arrastrarla abre «Reprogramar» con el día de destino ya elegido.
  await card.dragTo(to)
  const dialog = page.getByRole('dialog', { name: `Cita de ${pet}` })
  await expect(dialog.getByText('Reprogramar la cita')).toBeVisible()
  await expect(dialog.getByLabel('Nuevo día')).toHaveValue(target)
  await dialog.getByRole('button', { name: '10:00' }).click()
  await dialog.getByRole('combobox', { name: /Motivo/ }).click()
  await page.getByRole('option', { name: 'A pedido del tutor' }).click()
  await dialog.getByRole('button', { name: 'Reprogramar', exact: true }).click()
  await expect(dialog).toBeHidden()

  // La cita nueva está en el día de destino y la anterior quedó como reprogramada.
  await expect(to.getByRole('button', { name: new RegExp(`Cita de ${pet} a las 10:00`) })).toBeVisible()
  await expect(from.getByRole('button', { name: new RegExp(`Cita de ${pet} a las 10:00`) })).toContainText('Reprogramada')
})
