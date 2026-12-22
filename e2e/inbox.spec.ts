import { expect, test } from '@playwright/test'

// Solo lectura: usa los datos de ejemplo de DemoInboxSeeder y no los modifica, para que la prueba pueda repetirse.
test('la campana lleva a la bandeja con las tareas y alertas del rol', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill('vet@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('button', { name: /^Bandeja de trabajo/ }).click()
  const panel = page.getByRole('dialog', { name: 'Resumen de la bandeja' })
  await expect(panel.getByText('(ejemplo)').first()).toBeVisible()
  await panel.getByRole('link', { name: /^Ver todo/ }).click()

  await expect(page).toHaveURL(/\/bandeja$/)
  await expect(page.getByRole('heading', { name: 'Bandeja de trabajo' })).toBeVisible()
  await expect(page.getByText('(ejemplo)').first()).toBeVisible()

  await page.getByRole('tab', { name: 'Cerradas' }).click()
  await expect(page.getByRole('tab', { name: 'Cerradas' })).toHaveAttribute('aria-selected', 'true')
})
