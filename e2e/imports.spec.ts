import { expect, test } from '@playwright/test'

test('se revisa un CSV de clientes, se importa y se deshace', async ({ page }) => {
  const document = String(Date.now()).slice(-8)
  const fileName = `clientes-${document}.csv`
  await page.goto('/login')
  await page.getByLabel('Correo').fill('dev@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Importar datos' }).click()
  await page.getByLabel('Archivo de Excel o CSV').setInputFiles({
    name: fileName,
    mimeType: 'text/csv',
    buffer: Buffer.from(`tipo_documento;numero_documento;nombre\r\nDNI;${document};Migrada Prueba ${document}\r\nDNI;12;Mal Documento\r\n`),
  })
  await page.getByRole('button', { name: 'Revisar archivo' }).click()
  await expect(page.getByText('1 se importará')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Filas para revisar' })).toContainText('Fila 3')
  await page.screenshot({ path: 'e2e/_tmp/imports-preview.png', fullPage: true })

  await page.getByRole('button', { name: 'Importar 1 fila' }).click()
  await expect(page.getByText(/Importados 1\./)).toBeVisible()
  await page.getByRole('button', { name: `Deshacer ${fileName}` }).click()
  await page.getByRole('button', { name: 'Sí, deshacer' }).click()
  await expect(page.getByText('Se quitó 1 registro.')).toBeVisible()
  await page.screenshot({ path: 'e2e/_tmp/imports-revert.png' })
})
