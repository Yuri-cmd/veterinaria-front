import { writeFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

async function login(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()
}

test('la dirección crea una vacuna con protocolo, se aplica a un paciente y queda el refuerzo y el carné', async ({ page, browser }) => {
  const product = `Vacuna E2E ${Date.now()}`
  await login(page, 'director@vms.test')
  await page.getByRole('link', { name: 'Vacunas' }).click()
  await page.getByRole('tab', { name: 'Catálogo y protocolos' }).click()
  await page.getByRole('button', { name: '+ Nuevo producto' }).click()
  await page.getByLabel('Nombre').fill(product)
  await page.getByRole('button', { name: 'Guardar producto' }).click()
  await page.getByRole('button', { name: `Nuevo protocolo de ${product}` }).click()
  await page.getByLabel('Nombre del protocolo').fill('Anual')
  await page.getByRole('combobox', { name: 'Especie' }).click()
  await page.getByRole('option', { name: 'Perro' }).click()
  await page.getByLabel('Refuerzo cada (días)').fill('365')
  await page.getByRole('button', { name: 'Guardar protocolo' }).click()
  await expect(page.getByText('Anual: 1 dosis · refuerzo cada 365 días').last()).toBeVisible()

  const vet = await (await browser.newContext()).newPage()
  await login(vet, 'vet@vms.test')
  await vet.getByRole('link', { name: 'Pacientes' }).click()
  await vet.getByRole('searchbox', { name: 'Buscar paciente', exact: true }).fill('Rocky')
  await vet.getByRole('button', { name: /Ver ficha de Rocky/ }).first().click()
  await vet.getByRole('button', { name: 'Vacunas', exact: true }).click()
  await vet.getByRole('button', { name: '+ Registrar aplicación' }).click()
  await vet.getByRole('combobox', { name: 'Producto' }).click()
  await vet.getByRole('option', { name: `${product} (Vacuna)` }).click()
  await vet.getByRole('combobox', { name: 'Protocolo' }).click()
  await vet.getByRole('option', { name: 'Anual' }).click()
  await vet.getByLabel('Lote', { exact: true }).fill('L-2026')
  await vet.getByRole('button', { name: 'Guardar aplicación' }).click()
  await expect(vet.getByRole('list', { name: 'Próximos refuerzos' }).getByText(product)).toBeVisible()
  await expect(vet.getByRole('list', { name: 'Aplicaciones' }).getByText(`${product} · dosis 1`)).toBeVisible()
  await vet.screenshot({ path: 'e2e/_tmp/preventive.png', fullPage: true })

  const href = await vet.getByRole('link', { name: 'Carné PDF' }).getAttribute('href')
  const response = await vet.request.get(href!, { headers: { Referer: vet.url() } })
  expect(response.headers()['content-type']).toBe('application/pdf')
  writeFileSync('e2e/_tmp/card.pdf', await response.body())
})
