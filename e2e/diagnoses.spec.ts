import { expect, test } from '@playwright/test'

// Escribe datos: crea un diagnóstico «Prueba E2E …». Limpia la base de desarrollo después de correrlo.
test('la dirección médica agrega un diagnóstico, lo encuentra por su otro nombre y lo desactiva', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill('director@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Administración' }).click()
  await page.getByRole('tab', { name: 'Catálogos' }).click()
  await page.getByRole('tab', { name: 'Diagnósticos' }).click()
  const stamp = Date.now()
  const name = `Prueba E2E ${stamp}`
  await page.getByRole('button', { name: '+ Nuevo diagnóstico' }).click()
  const form = page.getByRole('form', { name: 'Nuevo diagnóstico' })
  await form.getByLabel('Nombre', { exact: true }).fill(name)
  await form.getByLabel('Otros nombres (opcional)').fill(`apodo ${stamp}`)
  await form.getByRole('combobox', { name: 'Clasificación' }).click()
  await page.getByRole('option', { name: 'Digestivo' }).click()
  await page.screenshot({ path: 'e2e/_tmp/diagnosis-form.png' })
  await form.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()

  await page.getByLabel('Buscar diagnóstico').fill(`apodo ${stamp}`)
  const row = page.getByRole('row', { name: new RegExp(name) })
  await expect(row).toContainText('Activo')
  await page.getByRole('button', { name: `Editar ${name}` }).click()
  await page.getByLabel('Disponible para anotar en las consultas').uncheck()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(row).toContainText('Inactivo')
  await page.screenshot({ path: 'e2e/_tmp/diagnoses.png' })
})
