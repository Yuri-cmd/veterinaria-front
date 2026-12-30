import { writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test('un veterinario emite un consentimiento, el tutor lo firma en pantalla y queda firmado', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill('vet@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Pacientes' }).click()
  await page.getByRole('button', { name: /Ver ficha/ }).first().click()
  await page.getByRole('button', { name: 'Documentos', exact: true }).click()
  await page.getByRole('button', { name: '+ Nuevo documento' }).click()
  await page.getByRole('combobox', { name: 'Plantilla' }).click()
  await page.getByRole('option', { name: 'Consentimiento de atención' }).click()
  await page.getByRole('button', { name: 'Crear borrador' }).click()
  const list = page.getByRole('list', { name: 'Documentos del paciente' })
  await list.getByRole('button', { name: 'Emitir' }).first().click()
  await list.getByRole('button', { name: 'Firmar' }).first().click()

  const pad = page.getByLabel('Espacio para firmar')
  const box = await pad.boundingBox()
  if (!box) throw new Error('sin lienzo')
  await page.mouse.move(box.x + 30, box.y + 40)
  await page.mouse.down()
  await page.mouse.move(box.x + 200, box.y + 80, { steps: 8 })
  await page.mouse.up()
  await page.getByRole('button', { name: 'Guardar firma' }).click()
  await expect(list.getByText('Firmado', { exact: true }).first()).toBeVisible()
  await page.screenshot({ path: 'e2e/_tmp/documents.png' })

  const link = list.getByRole('link', { name: /Ver PDF/ }).first()
  const response = await page.request.get((await link.getAttribute('href'))!, { headers: { Referer: page.url() } })
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toBe('application/pdf')
  writeFileSync('e2e/_tmp/documents.pdf', await response.body())
})
