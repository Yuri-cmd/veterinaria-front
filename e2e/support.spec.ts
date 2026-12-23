import { expect, test, type Page } from '@playwright/test'

async function login(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
}

const REASON = 'Prueba E2E: revisar las recetas del consultorio'

// Escribe: abre y revoca un acceso de soporte (queda en la auditoría de la clínica demo), pero termina sin acceso vigente.
test('el soporte abre un acceso, la administración lo ve y lo revoca, y el soporte lo pierde', async ({ browser }) => {
  const soporte = await (await browser.newContext()).newPage()
  const admin = await (await browser.newContext()).newPage()

  await login(soporte, 'plataforma@vms.test')
  await soporte.getByRole('link', { name: 'Clínicas' }).click()
  await soporte.getByRole('button', { name: 'Gestionar Veterinaria Demo' }).click()
  const form = soporte.getByRole('form', { name: 'Acceso de emergencia' })
  await form.getByLabel('Motivo').fill(REASON)
  await form.getByRole('button', { name: 'Abrir acceso de solo lectura' }).click()
  const bannerSoporte = soporte.getByRole('status', { name: 'Acceso de soporte activo' })
  await expect(bannerSoporte).toContainText('Veterinaria Demo')
  await expect(bannerSoporte).toContainText('solo lectura')

  await login(admin, 'dev@vms.test')
  const bannerClinica = admin.getByRole('status', { name: 'Acceso de soporte activo' })
  await expect(bannerClinica).toContainText(REASON)
  await admin.getByRole('link', { name: 'Administración' }).click()
  await admin.getByRole('tab', { name: 'Seguridad' }).click()
  const lista = admin.getByRole('region', { name: 'Accesos de soporte' })
  await expect(lista.getByRole('listitem').first()).toContainText('Vigente')
  await expect(lista.getByRole('listitem').first()).toContainText(REASON)

  await bannerClinica.getByRole('button', { name: 'Revocar acceso' }).click()
  await expect(bannerClinica).toBeHidden()
  await expect(lista.getByRole('listitem').first()).toContainText('Revocado')

  await soporte.reload()
  await expect(soporte.getByRole('status', { name: 'Acceso de soporte activo' })).toBeHidden()
})