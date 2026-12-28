import { expect, test } from '@playwright/test'

function randomWord(): string {
  return Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('').replace(/^./, (letter) => letter.toUpperCase())
}

function randomDni(): string {
  return String(Math.floor(10_000_000 + Math.random() * 89_999_999))
}

// Escribe datos: crea un cliente de prueba (nombre y DNI al azar) y registra y atiende una solicitud suya.
test('la administración registra una solicitud de datos personales, la atiende y queda en el historial del cliente', async ({ page }) => {
  const dni = randomDni()
  const name = `${randomWord()} ${randomWord()}`

  await page.goto('/login')
  await page.getByLabel('Correo').fill('dev@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  // Un cliente al que se le va a atender la solicitud.
  await page.getByRole('link', { name: 'Clientes' }).click()
  await page.getByRole('button', { name: 'Nuevo cliente' }).click()
  await page.getByLabel('Nombre completo').fill(name)
  await page.getByLabel('Número de documento').fill(dni)
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByLabel('Teléfono 1').fill(`9${dni}`)
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Registrar cliente' }).click()
  await expect(page.getByRole('region', { name: `Detalle de ${name}` })).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar detalle' }).click()

  // Registrar la solicitud.
  await page.getByRole('link', { name: 'Datos personales' }).click()
  await expect(page.getByRole('heading', { name: 'Solicitudes de datos personales' })).toBeVisible()
  await page.getByRole('button', { name: 'Nueva solicitud' }).click()
  const form = page.getByRole('form', { name: 'Nueva solicitud de datos personales' })
  await form.getByRole('button', { name: 'Registrar solicitud' }).click()
  await expect(form.getByText('Elige al cliente.')).toBeVisible()
  await form.getByRole('searchbox').fill(name.split(' ')[0] as string)
  await form.getByRole('button', { name: new RegExp(name) }).click()
  await expect(form.getByText('Hay que responderle en 20 días hábiles.')).toBeVisible()
  await form.getByRole('textbox', { name: /Detalle de lo que pide/ }).fill('Quiere saber qué datos suyos tiene la clínica')
  await form.getByRole('button', { name: 'Registrar solicitud' }).click()

  const detail = page.getByRole('region', { name: /^Solicitud SOL-/ })
  await expect(detail).toBeVisible()
  await expect(detail.getByText('Quedan 20 días hábiles')).toBeVisible()
  await expect(detail.locator('span').filter({ hasText: /^Recibida$/ })).toBeVisible()

  // Atenderla exige decir qué se hizo.
  await detail.getByRole('button', { name: 'Marcar como atendida' }).click()
  const closing = page.getByRole('form', { name: 'Marcar como atendida' })
  await closing.getByRole('button', { name: 'Marcar como atendida' }).click()
  await expect(closing.getByText(/Cuenta qué se hizo/)).toBeVisible()
  await closing.getByRole('textbox').fill('Se le entregó copia de sus datos por correo')
  await closing.getByRole('button', { name: 'Marcar como atendida' }).click()
  await expect(detail.getByText('Atendida', { exact: true })).toBeVisible()
  await expect(detail.getByText('Se le entregó copia de sus datos por correo')).toBeVisible()
  await detail.getByRole('button', { name: 'Cerrar' }).click()

  // Ya no está entre las abiertas, pero sí entre las cerradas.
  await expect(page.getByRole('cell', { name })).toBeHidden()
  await page.getByRole('button', { name: 'Cerradas' }).click()
  await expect(page.getByRole('cell', { name })).toBeVisible()

  // Y aparece en el historial del cliente.
  await page.getByRole('link', { name: 'Clientes' }).click()
  await page.getByRole('searchbox', { name: 'Buscar cliente' }).fill(dni)
  await page.getByRole('button', { name: `Ver ficha de ${name}` }).click()
  await page.getByRole('tab', { name: 'Historial' }).click()
  const requests = page.getByRole('list', { name: 'Solicitudes de datos del cliente' })
  await expect(requests.getByText('Atendida')).toBeVisible()
})
