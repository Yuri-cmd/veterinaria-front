import { expect, test, type Page } from '@playwright/test'

// Escribe datos: crea un paciente real con titular y una emergencia sin dueño, y los fusiona. Usa nombres y DNI al azar.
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

test('una emergencia sin dueño entra como provisional y luego se fusiona con su expediente, y se puede deshacer', async ({ browser }) => {
  const pet = randomWord()
  const owner = `${randomWord()} ${randomWord()}`
  const dni = randomDni()

  const reception = await (await browser.newContext()).newPage()
  await login(reception, 'recepcion@vms.test')

  // El expediente real del animal ya existía.
  await reception.getByRole('link', { name: 'Pacientes' }).click()
  await reception.getByRole('button', { name: 'Nuevo paciente' }).click()
  await reception.getByLabel('Nombre', { exact: true }).fill(pet)
  await reception.getByRole('combobox', { name: 'Especie' }).click()
  await reception.getByRole('option', { name: 'Perro' }).click()
  await reception.getByRole('button', { name: 'Siguiente' }).click()
  await reception.getByRole('radio', { name: 'Solo el año' }).click()
  await reception.getByLabel('Año de nacimiento').fill('2020')
  await reception.getByRole('button', { name: 'Siguiente' }).click()
  await reception.getByLabel('Titular').fill(owner)
  await reception.getByRole('button', { name: 'Registrar al titular ahora' }).click()
  await reception.getByLabel('Número de documento').fill(dni)
  await reception.getByLabel('Teléfono (opcional)').fill(`9${dni}`)
  await reception.getByRole('button', { name: 'Registrar y usar como titular' }).click()
  await reception.getByRole('button', { name: 'Registrar paciente' }).click()
  await expect(reception.getByRole('region', { name: `Detalle de ${pet}` })).toBeVisible()
  await reception.getByRole('button', { name: 'Cerrar detalle' }).click()

  // Llega un perro sin dueño conocido: se admite ya, sin inventar un titular.
  await reception.getByRole('link', { name: 'Admisión' }).click()
  await reception.getByRole('button', { name: 'Registrar llegada' }).click()
  const arrival = reception.getByRole('dialog', { name: 'Registrar llegada' })
  await arrival.getByRole('radio', { name: 'Emergencia sin dueño' }).click()
  await arrival.getByRole('combobox', { name: 'Especie' }).click()
  await arrival.getByRole('option', { name: 'Perro' }).click()
  await arrival.getByLabel('Color o señas').fill(`marrón ${pet}`)
  await arrival.getByRole('button', { name: 'Registrar emergencia' }).click()
  const waiting = reception.getByRole('region', { name: 'En espera' })
  await expect(waiting.getByText(/Sin titular identificado/).first()).toBeVisible()
  const queue = await waiting.innerText()
  const codes = [...queue.matchAll(/Provisional (PAC-\d+)/g)].map((match) => match[1])
  const provisional = codes.sort().at(-1) as string
  expect(provisional).toBeTruthy()

  // El veterinario lo identifica y lo fusiona con el expediente real.
  const vet = await (await browser.newContext()).newPage()
  await login(vet, 'vet@vms.test')
  await vet.getByRole('link', { name: 'Pacientes' }).click()
  await vet.getByRole('searchbox', { name: 'Buscar paciente' }).fill(`Provisional ${provisional}`)
  await vet.getByRole('button', { name: new RegExp(`Provisional ${provisional}`) }).first().click()
  const detail = vet.getByRole('region', { name: new RegExp(`Detalle de Provisional ${provisional}`) })
  await expect(detail).toBeVisible()
  await detail.getByRole('button', { name: 'Fusionar con su expediente' }).click()

  const dialog = vet.getByRole('dialog')
  await dialog.getByLabel('Busca al otro paciente').fill(pet)
  await dialog.getByRole('button', { name: new RegExp(pet) }).click()
  await expect(dialog.getByRole('radio', { name: `Conservar ${pet}` })).toBeChecked()
  await dialog.getByLabel('Motivo').fill('Llegó de emergencia y luego apareció su tutor')
  await dialog.getByRole('button', { name: /Fusionar/ }).click()

  // El provisional queda fusionado; el expediente real conserva el historial y permite deshacer.
  await expect(vet.getByRole('dialog', { name: 'Fusionar pacientes' })).toHaveCount(0)
  await expect(detail.getByText('Fusionado', { exact: true }).first()).toBeVisible()
  await vet.keyboard.press('Escape')
  await expect(vet.getByRole('dialog')).toHaveCount(0)
  await vet.getByRole('searchbox', { name: 'Buscar paciente' }).fill(pet)
  await vet.getByRole('button', { name: new RegExp(pet) }).first().click()
  const real = vet.getByRole('region', { name: `Detalle de ${pet}` })
  await expect(real.getByText(/Se fusionó «Provisional PAC-\d+» en esta ficha/)).toBeVisible()
  await real.getByRole('button', { name: 'Deshacer' }).click()
  await real.getByRole('button', { name: 'Sí, deshacer' }).click()
  await expect(real.getByText('Deshecha')).toBeVisible()
})
