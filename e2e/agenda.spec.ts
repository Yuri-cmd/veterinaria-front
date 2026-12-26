import { expect, test } from '@playwright/test'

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

test('recepción agenda una cita, la confirma y la cancela con su motivo', async ({ page }) => {
  const pet = randomWord()
  const owner = `${randomWord()} ${randomWord()}`
  const dni = randomDni()
  const day = nextWorkday()

  await page.goto('/login')
  await page.getByLabel('Correo').fill('recepcion@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  // Un paciente nuevo, con su titular, para agendarle.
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

  await page.getByRole('link', { name: 'Agenda y citas' }).click()
  await expect(page.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: 'Nueva cita' }).click()
  const form = page.getByRole('dialog', { name: 'Nueva cita' })
  await form.getByPlaceholder(/Busca por nombre/).fill(pet)
  await form.getByRole('button', { name: new RegExp(pet) }).click()
  await expect(form.getByText(`Tutor: ${owner}`)).toBeVisible()
  await form.getByRole('combobox', { name: /Servicio/ }).click()
  await page.getByRole('option', { name: /Consulta general/ }).click()
  await form.getByLabel('Día').fill(day)
  await form.getByRole('button', { name: '10:00' }).click()
  await form.getByLabel('Motivo de la visita').fill('Control anual')
  await form.getByRole('button', { name: 'Agendar cita' }).click()

  // Se abre el detalle de la cita recién creada, por confirmar.
  const detail = page.getByRole('dialog', { name: `Cita de ${pet}` })
  await expect(detail.getByText('Por confirmar')).toBeVisible()
  await expect(detail.getByText('Control anual')).toBeVisible()
  await detail.getByRole('button', { name: 'Confirmar cita' }).click()
  await expect(detail).toBeHidden()
  const card = page.getByRole('button', { name: new RegExp(`Cita de ${pet} a las 10:00`) })
  await expect(card).toContainText('Confirmada')

  // Cancelar exige un motivo de la lista.
  await card.click()
  await page.getByRole('dialog', { name: `Cita de ${pet}` }).getByRole('button', { name: 'Cancelar cita' }).click()
  await page.getByRole('dialog', { name: `Cita de ${pet}` }).getByRole('button', { name: 'Cancelar cita' }).click()
  await expect(page.getByText('Elige un motivo.')).toBeVisible()
  await page.getByRole('combobox', { name: /Motivo/ }).click()
  await page.getByRole('option', { name: 'A pedido del tutor' }).click()
  await page.getByRole('dialog', { name: `Cita de ${pet}` }).getByRole('button', { name: 'Cancelar cita' }).click()
  await expect(card).toContainText('Cancelada')
})

