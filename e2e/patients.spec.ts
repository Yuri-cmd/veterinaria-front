import { expect, test } from '@playwright/test'

function randomWord(): string {
  return Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('').replace(/^./, (letter) => letter.toUpperCase())
}

/** RUC válido de 11 dígitos: prefijo 20 + 8 dígitos al azar + dígito verificador (módulo 11) para no chocar entre corridas. */
function randomRuc(): string {
  const base = `20${String(Math.floor(10_000_000 + Math.random() * 89_999_999))}`
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const sum = base.split('').reduce((total, digit, index) => total + Number(digit) * weights[index], 0)
  return `${base}${(11 - (sum % 11)) % 10}`
}

function randomDni(): string {
  return String(Math.floor(10_000_000 + Math.random() * 89_999_999))
}

test('recepción registra un paciente con su titular nuevo en el mismo flujo, anota el peso y registra el fallecimiento', async ({ page }) => {
  const dni = randomDni()
  const owner = `${randomWord()} ${randomWord()}`
  const pet = randomWord()

  await page.goto('/login')
  await page.getByLabel('Correo').fill('recepcion@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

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
  // El titular no existe: se registra sin salir del alta del paciente.
  await page.getByLabel('Titular').fill(owner)
  await page.getByRole('button', { name: 'Registrar al titular ahora' }).click()
  await page.getByLabel('Número de documento').fill(dni)
  await page.getByLabel('Teléfono (opcional)').fill(`9${dni}`)
  await page.getByRole('button', { name: 'Registrar y usar como titular' }).click()
  await expect(page.getByText('Titular principal')).toBeVisible()
  await page.getByRole('button', { name: 'Registrar paciente' }).click()

  const detail = page.getByRole('region', { name: `Detalle de ${pet}` })
  await expect(detail).toBeVisible()
  await expect(detail.getByText(/PAC-\d+/)).toBeVisible()
  await expect(detail.getByText(/aprox\./)).toBeVisible()

  // El buscador global de la barra superior lo encuentra por nombre y abre su ficha.
  await detail.getByRole('button', { name: 'Cerrar detalle' }).click()
  await expect(detail).toBeHidden()
  await page.getByRole('combobox', { name: 'Buscar paciente o cliente' }).fill(pet)
  await page.getByRole('option', { name: new RegExp(`${pet}.*PAC-`) }).click()
  await expect(page).toHaveURL(/\/pacientes\?ficha=/)
  await expect(detail).toBeVisible()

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

test('recepción registra a una empresa como titular desde el alta del paciente', async ({ page }) => {
  const pet = randomWord()
  const company = `Agro ${randomWord()} SAC`

  await page.goto('/login')
  await page.getByLabel('Correo').fill('recepcion@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Pacientes' }).click()
  await page.getByRole('button', { name: 'Nuevo paciente' }).click()
  await page.getByLabel('Nombre', { exact: true }).fill(pet)
  await page.getByRole('combobox', { name: 'Especie' }).click()
  await page.getByRole('option', { name: 'Perro' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByLabel('Titular').fill(company)
  await page.getByRole('button', { name: 'Registrar al titular ahora' }).click()
  await page.getByRole('radio', { name: 'Empresa' }).click()
  // Un RUC con dígito verificador incorrecto lo rechaza el servidor y el mensaje sale bajo el campo.
  await page.getByLabel('RUC').fill('20123456789')
  await page.getByRole('button', { name: 'Registrar y usar como titular' }).click()
  await expect(page.getByText('El RUC no es válido.')).toBeVisible()
  // Con un RUC válido y único por corrida no se repite entre ejecuciones.
  await page.getByLabel('RUC').fill(randomRuc())
  await page.getByRole('button', { name: 'Registrar y usar como titular' }).click()
  await expect(page.getByText('Titular principal')).toBeVisible()
  await page.getByRole('button', { name: 'Registrar paciente' }).click()

  const detail = page.getByRole('region', { name: `Detalle de ${pet}` })
  await expect(detail).toBeVisible()
  await expect(detail.getByText(company)).toBeVisible()
})
