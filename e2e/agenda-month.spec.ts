import { expect, test } from '@playwright/test'

// Solo lectura: no crea datos. Recorre la vista Mes y el botón «Nueva cita» de la barra superior.
test('la agenda tiene vista Mes y «Nueva cita» de la barra superior abre el formulario', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill('recepcion@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  // Desde el inicio, el botón de la barra lleva a la agenda con el formulario abierto.
  await page.getByRole('button', { name: 'Nueva cita' }).first().click()
  await expect(page).toHaveURL(/\/agenda$/)
  const dialog = page.getByRole('dialog', { name: 'Nueva cita' })
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()

  // Vista Mes: dibuja el mes completo y permite avanzar y volver.
  await page.getByRole('radio', { name: 'Mes' }).check()
  const month = new Date().toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })
  await expect(page.getByText(new RegExp(month.split(' ')[0] as string, 'i')).first()).toBeVisible()
  await page.getByRole('button', { name: 'Mes siguiente' }).click()
  await page.getByRole('button', { name: 'Mes anterior' }).click()

  // Pulsar un día abre la vista del día.
  await page.getByRole('button', { name: /^Ver el / }).first().click()
  await expect(page.getByRole('radio', { name: 'Día' })).toBeChecked()
})
