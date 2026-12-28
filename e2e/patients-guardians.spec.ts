import { expect, test, type Page } from '@playwright/test'

function randomWord(): string {
  return Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('').replace(/^./, (letter) => letter.toUpperCase())
}

function randomDni(): string {
  return String(Math.floor(10_000_000 + Math.random() * 89_999_999))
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

// Escribe datos: crea dos pacientes (y sus titulares) con nombres al azar; la segunda titular se autoriza como responsable de la primera.
test('recepción autoriza a otra persona como responsable de un paciente y luego termina la autorización', async ({ page }) => {
  const pet = randomWord()
  const owner = `${randomWord()} ${randomWord()}`
  const other = randomWord()
  const otherOwner = `${randomWord()} ${randomWord()}`

  await page.goto('/login')
  await page.getByLabel('Correo').fill('recepcion@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()
  await createPatient(page, pet, owner, randomDni())
  await createPatient(page, other, otherOwner, randomDni())

  // Abrir la ficha del primer paciente y su pestaña Responsables.
  await page.getByRole('searchbox', { name: 'Buscar paciente', exact: true }).fill(pet)
  await page.getByRole('button', { name: `Ver ficha de ${pet}` }).click()
  const detail = page.getByRole('region', { name: `Detalle de ${pet}` })
  await detail.getByRole('tab', { name: 'Responsables' }).click()
  const panel = detail.getByRole('region', { name: 'Responsables y autorizaciones' })
  await expect(panel.getByText('Titular principal')).toBeVisible()
  await expect(panel.getByText('Nadie más tiene autorizaciones sobre este paciente.')).toBeVisible()

  // Agregar a la otra persona: puede recoger y recibir resultados, con su respaldo.
  await panel.getByRole('button', { name: '+ Agregar responsable' }).click()
  const form = panel.getByRole('form', { name: 'Agregar responsable' })
  await form.getByRole('button', { name: 'Agregar responsable' }).click()
  await expect(form.getByText('Elige a la persona.')).toBeVisible()
  await form.getByRole('searchbox').fill(otherOwner.split(' ')[0] as string)
  await form.getByRole('button', { name: new RegExp(otherOwner) }).click()
  await form.getByRole('checkbox', { name: 'Recoger al paciente' }).check()
  await form.getByRole('checkbox', { name: 'Recibir resultados' }).check()
  await form.getByRole('textbox', { name: /¿Con qué se respalda\?/ }).fill('Firmó el formato de autorización')
  await form.getByRole('button', { name: 'Agregar responsable' }).click()

  const row = panel.getByRole('listitem').filter({ hasText: otherOwner })
  await expect(row.getByText('Vigente')).toBeVisible()
  await expect(row.getByText('Recoger al paciente')).toBeVisible()
  await expect(row.getByText('Recibir resultados')).toBeVisible()
  await expect(row.getByText('Recibir información')).toBeHidden()
  await expect(row.getByText(/Respaldo: Firmó el formato de autorización/)).toBeVisible()

  // Terminar la autorización: rige de inmediato y queda en el historial, con opción de renovar.
  await row.getByRole('button', { name: `Terminar la autorización de ${otherOwner}` }).click()
  await row.getByRole('button', { name: 'Sí, terminar' }).click()
  await expect(row.getByText('Terminada')).toBeVisible()
  await expect(row.getByRole('button', { name: `Renovar a ${otherOwner}` })).toBeVisible()

  // R14: antes de dar información, se comprueba quién lo pide y queda constancia.
  const verify = detail.getByRole('region', { name: 'Verificación de identidad' })
  await expect(verify.getByText('Aún no se ha verificado a nadie.')).toBeVisible()
  await verify.getByRole('button', { name: '+ Verificar identidad' }).click()
  const check = verify.getByRole('form', { name: 'Verificar identidad' })
  await check.getByRole('button', { name: 'Comprobar y registrar' }).click()
  await expect(verify.getByRole('status').getByText(new RegExp(`${owner} sí puede: recibir información`))).toBeVisible()

  // La autorización que acabamos de terminar ya no sirve para recoger al paciente.
  await verify.getByRole('button', { name: '+ Verificar identidad' }).click()
  await check.getByRole('combobox', { name: '¿Quién lo pide?' }).click()
  await page.getByRole('option', { name: otherOwner }).click()
  await check.getByRole('combobox', { name: '¿Qué pide?' }).click()
  await page.getByRole('option', { name: 'Recoger al paciente' }).click()
  await check.getByRole('button', { name: 'Comprobar y registrar' }).click()
  await expect(verify.getByRole('status').getByText(/No dar lo solicitado\. Su autorización no está vigente\./)).toBeVisible()

  const history = verify.getByRole('list', { name: 'Verificaciones recientes' })
  await expect(history.getByRole('listitem')).toHaveCount(2)
  await expect(history.getByText('No autorizada')).toBeVisible()
})
