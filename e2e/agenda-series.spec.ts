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

// Escribe datos: crea dos pacientes, una serie de citas y una solicitud en lista de espera con nombres al azar.
test('recepción cancela «esta y las siguientes» de una serie y ofrece el horario liberado desde la bandeja', async ({ page }) => {
  test.setTimeout(90_000)
  const pet = randomWord()
  const owner = `${randomWord()} ${randomWord()}`
  const waiting = randomWord()
  const waitingOwner = `${randomWord()} ${randomWord()}`
  const day = nextWorkday()

  await page.goto('/login')
  await page.getByLabel('Correo').fill('recepcion@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()
  await createPatient(page, pet, owner, randomDni())
  await createPatient(page, waiting, waitingOwner, randomDni())

  // Una serie de 3 controles semanales a las 10:00.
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
  await form.getByRole('button', { name: 'Agendar cita' }).click()
  const detail = page.getByRole('dialog', { name: `Cita de ${pet}` })
  await expect(detail.getByText('Control periódico: cita 1 de 3')).toBeVisible()
  await detail.getByRole('button', { name: 'Cerrar' }).click()

  // Otra persona espera un turno de consulta general desde ese día.
  await page.getByRole('button', { name: 'Lista de espera' }).click()
  const panel = page.getByRole('dialog', { name: 'Lista de espera' })
  await panel.getByRole('button', { name: 'Agregar a la lista' }).click()
  const add = panel.getByRole('form', { name: 'Agregar a la lista de espera' })
  await add.getByPlaceholder(/Busca por nombre/).fill(waiting)
  await add.getByRole('button', { name: new RegExp(waiting) }).click()
  await add.getByRole('combobox', { name: /Servicio/ }).click()
  await page.getByRole('option', { name: 'Consulta general' }).click()
  await add.getByLabel('Le sirve desde').fill(day)
  await add.getByRole('button', { name: 'Agregar a la lista' }).click()
  await expect(panel.getByText(waiting, { exact: true })).toBeVisible()
  await panel.getByRole('button', { name: 'Cerrar' }).click()

  // Cancelar esta y las siguientes: las tres quedan canceladas con una sola acción.
  await page.getByRole('radio', { name: 'Semana' }).check()
  await page.locator(`section[data-day="${day}"]`).getByRole('button', { name: new RegExp(`Cita de ${pet} a las 10:00`) }).click()
  const cita = page.getByRole('dialog', { name: `Cita de ${pet}` })
  await cita.getByRole('button', { name: 'Cancelar cita' }).click()
  await cita.getByRole('radio', { name: 'Esta y las 2 siguientes' }).click()
  await cita.getByRole('combobox', { name: /Motivo/ }).click()
  await page.getByRole('option', { name: 'A pedido del tutor' }).click()
  await cita.getByRole('button', { name: 'Cancelar la serie' }).click()
  await expect(cita).toBeHidden()
  await expect(page.getByRole('button', { name: new RegExp(`Cita de ${pet} a las 10:00`) })).toContainText('Cancelada')
  await page.getByRole('button', { name: 'Semana siguiente' }).click()
  await expect(page.getByRole('button', { name: new RegExp(`Cita de ${pet} a las 10:00`) })).toContainText('Cancelada')

  // La bandeja avisa que se liberó un horario con alguien esperando: se ofrece y se agenda desde ahí.
  // Puede haber tareas de otras citas canceladas: se recorren hasta dar con la que trae a quien esperaba.
  const offer = page.getByRole('dialog', { name: 'Horario liberado' })
  await page.getByRole('link', { name: /Bandeja/ }).first().click()
  const links = page.getByRole('link', { name: /Ofrecer el horario/ })
  await expect(links.first()).toBeVisible()
  const total = await links.count()
  let found = false
  for (let index = 0; index < total && !found; index += 1) {
    await links.nth(index).click()
    await expect(offer).toBeVisible()
    // El resumen del horario aparece cuando ya cargó la lista de quienes esperan (o el aviso de que esa cita ya no existe): recién ahí se sabe si está esa persona.
    await expect(offer.getByText(/\d{2}:\d{2} a \d{2}:\d{2}|No se pudo cargar el horario/)).toBeVisible()
    found = (await offer.getByText(waiting, { exact: true }).count()) > 0
    if (!found) {
      await offer.getByRole('button', { name: 'Cerrar' }).click()
      await expect(offer).toBeHidden()
      await page.getByRole('link', { name: /Bandeja/ }).first().click()
      await expect(links.first()).toBeVisible()
    }
  }
  expect(found).toBe(true)
  await offer.getByRole('listitem').filter({ hasText: waiting }).getByRole('button', { name: 'Ofrecer este horario' }).click()
  const confirm = offer.getByRole('form', { name: `Ofrecer el horario a ${waiting}` })
  await confirm.getByRole('checkbox', { name: 'El tutor ya confirmó que viene' }).check()
  await confirm.getByRole('button', { name: `Agendar a ${waiting}` }).click()

  // La agenda salta a ese día y muestra a quien esperaba, en la misma hora.
  await expect(offer).toBeHidden()
  await expect(page.getByRole('button', { name: new RegExp(`Cita de ${waiting} a las 10:00`) })).toBeVisible()
})
