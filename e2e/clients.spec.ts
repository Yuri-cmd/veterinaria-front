import { expect, test } from '@playwright/test'

/** DNI de 8 dígitos distinto en cada ejecución, para que la prueba pueda repetirse sin chocar con la anterior. */
function randomWord(): string {
  return Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('').replace(/^./, (letter) => letter.toUpperCase())
}

function randomDni(): string {
  return String(Math.floor(10_000_000 + Math.random() * 89_999_999))
}

test('recepción registra a un cliente, lo encuentra por búsqueda y lo desactiva', async ({ page }) => {
  const dni = randomDni()
  // Nombre y teléfono propios de cada ejecución: si se repitieran, el servidor los avisaría como duplicados.
  const name = `${randomWord()} ${randomWord()}`
  const phone = `9${dni}`

  await page.goto('/login')
  await page.getByLabel('Correo').fill('recepcion@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Clientes' }).click()
  await expect(page.getByRole('heading', { name: 'Clientes', exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Nuevo cliente' }).click()
  await page.getByLabel('Nombre completo').fill(name)
  await page.getByLabel('Número de documento').fill(dni)
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByLabel('Teléfono 1').fill(phone)
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Registrar cliente' }).click()

  const detail = page.getByRole('region', { name: `Detalle de ${name}` })
  await expect(detail).toBeVisible()
  await expect(detail.getByText(phone)).toBeVisible()

  // Una búsqueda por el documento lo encuentra.
  await detail.getByRole('button', { name: 'Cerrar detalle' }).click()
  await page.getByRole('searchbox', { name: 'Buscar cliente' }).fill(dni)
  await expect(page.getByRole('button', { name: `Ver ficha de ${name}` })).toBeVisible()

  // Registrar otro con el mismo documento lo rechaza el servidor.
  await page.getByRole('button', { name: 'Nuevo cliente' }).click()
  await page.getByLabel('Nombre completo').fill('Otra Persona')
  await page.getByLabel('Número de documento').fill(dni)
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Registrar cliente' }).click()
  await expect(page.getByText(/ya está registrado|ya existe|ya pertenece/i).first()).toBeVisible()
  await page.getByRole('button', { name: 'Cancelar' }).click()

  // El historial del cliente: sin mascotas ni citas todavía, pero con su consentimiento de alta.
  await page.getByRole('button', { name: `Ver ficha de ${name}` }).click()
  await page.getByRole('tab', { name: 'Historial' }).click()
  await expect(page.getByText('Todavía no tiene mascotas registradas.')).toBeVisible()
  await expect(page.getByText('Todavía no tiene citas.')).toBeVisible()
  await expect(page.getByText('Todavía no se le ha enviado ningún aviso.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Consentimientos' }).getByText(/Recibe avisos de citas y resultados/)).toBeVisible()
  await expect(page.getByRole('list', { name: 'Cambios de consentimiento' }).getByText(/Avisos de citas y resultados: Sí/)).toBeVisible()
  await page.getByRole('tab', { name: 'Datos' }).click()

  // Se desactiva y deja de salir entre los activos.
  await page.getByRole('button', { name: 'Desactivar' }).click()
  await expect(page.getByText('Inactivo').first()).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar detalle' }).click()
  await expect(page.getByRole('button', { name: `Ver ficha de ${name}` })).toBeHidden()
})
