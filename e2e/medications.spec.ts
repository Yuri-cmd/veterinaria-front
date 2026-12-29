import { expect, test } from '@playwright/test'

test('la dirección médica crea un medicamento y le fija una dosis máxima por especie', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill('director@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Administración' }).click()
  await page.getByRole('tab', { name: 'Farmacia' }).click()
  const name = `Prueba E2E ${Date.now()}`
  await page.getByRole('button', { name: '+ Nuevo medicamento' }).click()
  await page.getByLabel('Nombre', { exact: true }).fill(name)
  await page.getByLabel('Principio activo').fill(name)
  await page.getByRole('combobox', { name: 'Forma' }).click()
  await page.getByRole('option', { name: 'Tableta' }).click()
  await page.getByRole('button', { name: 'Guardar' }).click()

  await page.getByLabel('Buscar medicamento').fill(name)
  await page.getByRole('button', { name: `Dosis máxima de ${name}` }).click()
  await page.getByRole('button', { name: '+ Agregar especie' }).click()
  await page.getByRole('combobox', { name: 'Especie' }).click()
  await page.getByRole('option').nth(1).click()
  await page.getByLabel('Máximo por toma').fill('20')
  await page.getByLabel('Máximo por día (opcional)').fill('40')
  await page.screenshot({ path: 'e2e/_tmp/dose-limits.png' })
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('row', { name: new RegExp(name) })).not.toContainText('Sin definir')
  await page.screenshot({ path: 'e2e/_tmp/medications.png' })
})
