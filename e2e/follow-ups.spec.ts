import { expect, test } from '@playwright/test'

test('se programa un seguimiento, se registra la respuesta del tutor y se cierra', async ({ page }) => {
  const reason = `Revisar apetito ${Date.now()}`
  await page.goto('/login')
  await page.getByLabel('Correo').fill('vet@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Pacientes' }).click()
  await page.getByRole('searchbox', { name: 'Buscar paciente', exact: true }).fill('Rocky')
  await page.getByRole('button', { name: /Ver ficha de Rocky/ }).first().click()
  await page.getByRole('button', { name: 'Seguimiento', exact: true }).click()
  await page.getByRole('button', { name: '+ Nuevo seguimiento' }).click()
  await page.getByRole('combobox', { name: 'Tipo de seguimiento' }).click()
  await page.getByRole('option', { name: 'Llamada', exact: true }).click()
  await page.getByLabel('Qué hay que controlar').fill(reason)
  await page.getByLabel('Para cuándo').fill(new Date(Date.now() + 2 * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Lima' }))
  await page.getByRole('button', { name: 'Programar seguimiento' }).click()

  await page.getByRole('button', { name: `Abrir seguimiento de Rocky: ${reason}` }).click()
  await page.getByRole('button', { name: 'Registrar contacto' }).click()
  await page.getByLabel('Qué dijo el tutor').fill('Ya come normal')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText('Contacto · Teléfono · respondió')).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar seguimiento' }).click()
  await page.getByRole('combobox', { name: 'Resultado' }).click()
  await page.getByRole('option', { name: 'Control completado' }).click()
  await page.getByLabel('Cómo terminó').fill('Sin molestias')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByText(/· Control completado/)).toBeVisible()
  await page.screenshot({ path: 'e2e/_tmp/follow-up.png' })
})
