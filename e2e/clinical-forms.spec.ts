import { expect, test } from '@playwright/test'

// Escribe datos: crea un formulario de prueba. Limpia la base de desarrollo después de correrlo.
test('la dirección médica define un formulario de consulta con una lista y un número', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill('director@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Administración' }).click()
  await page.getByRole('tab', { name: 'Catálogos' }).click()
  await page.getByRole('tab', { name: 'Formularios de consulta' }).click()
  const name = `Prueba E2E ${Date.now()}`
  await page.getByRole('button', { name: '+ Nuevo formulario' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Nombre del formulario').fill(name)
  await dialog.getByLabel('Perro').check()
  await dialog.getByLabel('Qué se pregunta').fill('Pelaje')
  await dialog.getByRole('combobox', { name: 'Cómo se responde' }).click()
  await page.getByRole('option', { name: 'Lista de opciones' }).click()
  await dialog.getByLabel('Opciones').fill('Brillante, Opaco')
  await page.screenshot({ path: 'e2e/_tmp/clinical-form.png' })
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await expect(dialog).toBeHidden()

  const row = page.getByRole('listitem').filter({ hasText: name })
  await expect(row).toContainText('Perro')
  await page.screenshot({ path: 'e2e/_tmp/clinical-forms.png' })
  // Se desactiva para que no aparezca en las consultas de las demás pruebas.
  await row.getByRole('button', { name: `Editar ${name}` }).click()
  await page.getByRole('dialog').getByLabel('En uso').uncheck()
  await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click()
  await expect(row).toContainText('Desactivado')
})
