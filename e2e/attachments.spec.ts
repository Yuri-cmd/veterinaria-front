import { expect, test } from '@playwright/test'

test('un veterinario adjunta una foto a la historia, la abre y un archivo disfrazado se rechaza', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill('vet@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Pacientes' }).click()
  await page.getByRole('button', { name: /Ver ficha/ }).first().click()
  await page.getByRole('button', { name: 'Ver historia clínica' }).click()
  const section = page.getByRole('region', { name: 'Archivos adjuntos' })

  await section.getByRole('button', { name: '+ Subir archivo' }).click()
  const dialog = page.getByRole('dialog', { name: 'Subir archivo' })
  await dialog.getByLabel(/Archivo/).setInputFiles({ name: 'falso.pdf', mimeType: 'application/pdf', buffer: Buffer.from('<html>no soy un pdf</html>') })
  await dialog.getByRole('button', { name: 'Subir', exact: true }).click()
  await expect(dialog.getByText(/no se admite/)).toBeVisible()

  const name = `herida-${Date.now()}.png`
  await dialog.getByLabel(/Archivo/).setInputFiles({ name, mimeType: 'image/png', buffer: await page.screenshot() })
  await dialog.getByRole('button', { name: 'Subir', exact: true }).click()
  const link = section.getByRole('link', { name: `Abrir ${name}` })
  await expect(link).toBeVisible()

  const [opened] = await Promise.all([page.context().waitForEvent('response', (response) => response.url().includes('/download')), link.click()])
  expect(opened.status()).toBe(200)
  await page.screenshot({ path: 'e2e/_tmp/attachments.png', fullPage: true })
})
