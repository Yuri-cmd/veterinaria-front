import { expect, test } from '@playwright/test'

// Solo lectura: el personal de soporte ve las clínicas y abre el detalle de una, sin cambiar planes.
test('el soporte de la plataforma ve las clínicas y su plan', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill('plataforma@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()

  await page.getByRole('link', { name: 'Clínicas' }).click()
  await expect(page.getByRole('heading', { name: 'Clínicas' })).toBeVisible()
  await expect(page.getByRole('table', { name: 'Clínicas' })).toContainText('Veterinaria Demo')

  await page.getByRole('button', { name: 'Gestionar Veterinaria Demo' }).click()
  await expect(page.getByRole('region', { name: 'Plan' })).toContainText('Integral')
  await expect(page.getByRole('switch', { name: 'Laboratorio: activo' })).toBeVisible()
  await page.getByRole('button', { name: 'Volver a las clínicas' }).click()
  await expect(page.getByRole('table', { name: 'Clínicas' })).toBeVisible()

})
