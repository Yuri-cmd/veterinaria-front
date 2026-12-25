import { expect, test } from '@playwright/test'

function randomWord(): string {
  return Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('').replace(/^./, (letter) => letter.toUpperCase())
}

function randomDni(): string {
  return String(Math.floor(10_000_000 + Math.random() * 89_999_999))
}

test('recepción registra un cliente y su paciente, anota el peso y registra el fallecimiento', async ({ page }) => {
  const dni = randomDni()
  const owner = `${randomWord()} ${randomWord()}`
  const pet = randomWord()

  await page.goto('/login')
  await page.getByLabel('Correo').fill('recepcion@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  // El titular debe existir: se registra primero como cliente.
  await page.getByRole('link', { name: 'Clientes' }).click()
  await page.getByRole('button', { name: 'Nuevo cliente' }).click()
  await page.getByLabel('Nombre completo').fill(owner)
  await page.getByLabel('Número de documento').fill(dni)
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByLabel('Teléfono 1').fill(`9${dni}`)
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Registrar cliente' }).click()
  await expect(page.getByRole('region', { name: `Detalle de ${owner}` })).toBeVisible()

  await page.getByRole('link', { name: 'Pacientes' }).click()
  await expect(page.getByRole('heading', { name: 'Pacientes', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Nuevo paciente' }).click()
  await page.getByLabel('Nombre', { exact: true }).fill(pet)
  await page.getByRole('combobox', { name: 'Especie' }).click()
  await page.getByRole('option', { name: 'Perro' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('radio', { name: 'Solo el año' }).click()
  await page.getByLabel('Año de nacimiento').fill('2021')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByLabel('Titular').fill(owner.split(' ')[0] ?? owner)
  await page.getByRole('button', { name: new RegExp(owner) }).click()
  await page.getByRole('button', { name: 'Registrar paciente' }).click()

  const detail = page.getByRole('region', { name: `Detalle de ${pet}` })
  await expect(detail).toBeVisible()
  await expect(detail.getByText(/PAC-\d+/)).toBeVisible()
  await expect(detail.getByText(/aprox\./)).toBeVisible()

  await detail.getByLabel('Peso (kg)').fill('12.5')
  await detail.getByRole('button', { name: 'Agregar peso' }).click()
  await expect(detail.getByText(/12[.,]5 kg/)).toBeVisible()

  await detail.getByRole('button', { name: 'Registrar fallecimiento' }).click()
  await detail.getByLabel('Fecha y hora').fill('2026-12-20T15:30')
  await detail.getByRole('button', { name: 'Confirmar fallecimiento' }).click()
  await expect(detail.getByText('Su expediente se conserva. No recibe citas, recetas ni recordatorios.')).toBeVisible()
  await expect(detail.getByRole('button', { name: 'Editar' })).toBeHidden()
  // Recepción no puede revertirlo: es de la dirección médica.
  await expect(detail.getByRole('button', { name: 'Revertir fallecimiento' })).toBeHidden()

  // Ya no sale entre los activos.
  await detail.getByRole('button', { name: 'Cerrar detalle' }).click()
  await page.getByRole('searchbox', { name: 'Buscar paciente', exact: true }).fill(pet)
  await expect(page.getByText('No se encontró ningún paciente con esa búsqueda.')).toBeVisible()
  await page.getByRole('button', { name: 'Fallecidos' }).click()
  await expect(page.getByRole('button', { name: `Ver ficha de ${pet}` })).toBeVisible()
})
