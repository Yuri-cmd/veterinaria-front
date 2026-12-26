import { expect, test, type Page } from '@playwright/test'

function randomWord(): string {
  return Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('').replace(/^./, (letter) => letter.toUpperCase())
}

function randomDni(): string {
  return String(Math.floor(10_000_000 + Math.random() * 89_999_999))
}

async function login(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()
}

test('recepción registra la llegada sin cita y el veterinario hace el triaje y atiende', async ({ browser }) => {
  const pet = randomWord()
  const owner = `${randomWord()} ${randomWord()}`
  const dni = randomDni()

  const reception = await (await browser.newContext()).newPage()
  await login(reception, 'recepcion@vms.test')
  await reception.getByRole('link', { name: 'Pacientes' }).click()
  await reception.getByRole('button', { name: 'Nuevo paciente' }).click()
  await reception.getByLabel('Nombre', { exact: true }).fill(pet)
  await reception.getByRole('combobox', { name: 'Especie' }).click()
  await reception.getByRole('option', { name: 'Perro' }).click()
  await reception.getByRole('button', { name: 'Siguiente' }).click()
  await reception.getByRole('radio', { name: 'Solo el año' }).click()
  await reception.getByLabel('Año de nacimiento').fill('2021')
  await reception.getByRole('button', { name: 'Siguiente' }).click()
  await reception.getByLabel('Titular').fill(owner)
  await reception.getByRole('button', { name: 'Registrar al titular ahora' }).click()
  await reception.getByLabel('Número de documento').fill(dni)
  await reception.getByLabel('Teléfono (opcional)').fill(`9${dni}`)
  await reception.getByRole('button', { name: 'Registrar y usar como titular' }).click()
  await reception.getByRole('button', { name: 'Registrar paciente' }).click()
  await expect(reception.getByRole('region', { name: `Detalle de ${pet}` })).toBeVisible()
  await reception.getByRole('button', { name: 'Cerrar detalle' }).click()

  // El veterinario ya tiene la cola abierta cuando llega el paciente.
  const vet = await (await browser.newContext()).newPage()
  await login(vet, 'vet@vms.test')
  await vet.getByRole('link', { name: 'Admisión' }).click()
  await expect(vet.getByRole('heading', { name: 'Admisión', exact: true })).toBeVisible()

  // Llegada sin cita: entra a la cola de espera.
  await reception.getByRole('link', { name: 'Admisión' }).click()
  await expect(reception.getByRole('heading', { name: 'Admisión', exact: true })).toBeVisible()
  await reception.getByRole('button', { name: 'Registrar llegada' }).click()
  const arrival = reception.getByRole('dialog', { name: 'Registrar llegada' })
  await arrival.getByRole('radio', { name: 'Sin cita' }).click()
  await arrival.getByPlaceholder(/Busca por nombre/).fill(pet)
  await arrival.getByRole('button', { name: new RegExp(pet) }).click()
  await arrival.getByLabel('Motivo de la visita').fill('Cojea de la pata trasera')
  await arrival.getByRole('button', { name: 'Registrar llegada' }).click()
  await expect(reception.getByRole('region', { name: 'En espera' }).getByText(pet)).toBeVisible()

  // Tiempo real (Reverb): la cola del veterinario se actualiza sola, mucho antes del sondeo de respaldo (60 s con la conexión viva).
  await expect(vet.getByRole('region', { name: 'En espera' }).getByText(pet)).toBeVisible({ timeout: 6000 })

  // El veterinario abre la admisión, hace el triaje, decide el destino y atiende.
  await vet.getByRole('button', { name: `Abrir admisión de ${pet}` }).click()
  const detail = vet.getByRole('dialog', { name: 'Admisión' })
  await detail.getByRole('button', { name: 'Hoja de triaje' }).click()
  const sheet = detail.getByRole('form', { name: 'Hoja de triaje' })
  await sheet.getByLabel(/Temperatura/).fill('39.4')
  await sheet.getByLabel('Dolor (0 a 10)').fill('6')
  await sheet.getByLabel('Sangrado').check()
  await sheet.getByRole('button', { name: 'Guardar triaje' }).click()
  await expect(detail.getByText(/Temp\. 39.4 °C/)).toBeVisible()
  await expect(detail.getByText('Dolor: 6/10')).toBeVisible()
  await detail.getByRole('button', { name: 'Iniciar atención' }).click()
  await expect(vet.getByRole('region', { name: 'En atención' }).getByText(pet)).toBeVisible()

  await vet.getByRole('button', { name: `Abrir admisión de ${pet}` }).click()
  await vet.getByRole('dialog', { name: 'Admisión' }).getByRole('button', { name: 'Finalizar' }).click()
  await expect(vet.getByRole('region', { name: 'Finalizadas' }).getByText(pet)).toBeVisible()
})
