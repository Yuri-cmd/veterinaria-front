import { expect, test } from '@playwright/test'

// Escribe datos: deja un texto propio de sede y lo quita al final.
test('la dirección médica da a una sede su propio texto de plantilla y vuelve al general', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill('director@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Documentos' }).click()
  await page.getByRole('button', { name: 'Texto por sede de Constancia de atención' }).click()
  const dialog = page.getByRole('dialog')
  // La ventana trae su tarjeta: sin fondo propio el texto se mezclaba con la página.
  await expect(dialog.locator(':scope > div').first()).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  const field = dialog.getByLabel('Texto para esta sede')
  await field.fill(`${await field.inputValue()}\n\nAtención de lunes a sábado.`)
  await page.screenshot({ path: 'e2e/_tmp/template-branch.png' })
  await dialog.getByRole('button', { name: 'Guardar texto de la sede' }).click()
  await expect(dialog).toBeHidden()
  const row = page.getByRole('listitem').filter({ hasText: 'Constancia de atención' })
  await expect(row).toContainText('texto propio en')

  await page.getByRole('button', { name: 'Texto por sede de Constancia de atención' }).click()
  await page.getByRole('button', { name: 'Volver al texto general' }).click()
  await expect(row).not.toContainText('texto propio en')
})
