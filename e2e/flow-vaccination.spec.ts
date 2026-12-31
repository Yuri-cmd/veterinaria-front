import { execFileSync } from 'node:child_process'
import { expect, test, type Browser, type Page } from '@playwright/test'

// Recorrido de vacunación (especificación §35.D, pasos 1 a 6).
// Escribe datos: un producto con protocolo, una aplicación a Max, su certificado y el aviso de refuerzo.
// Corre los procesos de recordatorios, así que solo contra la base de desarrollo. PHP_BINARY indica qué PHP usar.
const artisan = (command: string) => execFileSync(process.env.PHP_BINARY ?? 'php', ['artisan', command], { cwd: '../backend', encoding: 'utf8' })

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Lima' })

async function signIn(browser: Browser, email: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage()
  await page.goto('/login')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()
  return page
}

test('vacunación de extremo a extremo: desde el historial hasta el aviso del refuerzo', async ({ browser }) => {
  test.setTimeout(120_000)
  const product = `Vacuna recorrido ${Date.now()}`

  // Antes del recorrido, la dirección médica define el producto y su protocolo.
  const director = await signIn(browser, 'director@vms.test')
  await director.getByRole('link', { name: 'Vacunas' }).click()
  await director.getByRole('tab', { name: 'Catálogo y protocolos' }).click()
  await director.getByRole('button', { name: '+ Nuevo producto' }).click()
  await director.getByLabel('Nombre').fill(product)
  await director.getByLabel('Vía de aplicación (opcional)').fill('Subcutánea')
  await director.getByRole('button', { name: 'Guardar producto' }).click()
  await director.getByRole('button', { name: `Nuevo protocolo de ${product}` }).click()
  await director.getByLabel('Nombre del protocolo').fill('Anual')
  await director.getByRole('combobox', { name: 'Especie' }).click()
  await director.getByRole('option', { name: 'Perro' }).click()
  await director.getByLabel('Refuerzo cada (días)').fill('365')
  await director.getByRole('button', { name: 'Guardar protocolo' }).click()
  await expect(director.getByText('Anual: 1 dosis · refuerzo cada 365 días').last()).toBeVisible()

  // 1. Consultar paciente e historial preventivo.
  const vet = await signIn(browser, 'vet@vms.test')
  await vet.getByRole('link', { name: 'Pacientes' }).click()
  await vet.getByRole('searchbox', { name: 'Buscar paciente', exact: true }).fill('Max')
  await vet.getByRole('button', { name: /Ver ficha de Max/ }).first().click()
  await vet.getByRole('button', { name: 'Vacunas', exact: true }).click()
  await expect(vet.getByRole('heading', { name: 'Vacunas de Max' })).toBeVisible()

  // 2. Validar protocolo y condición clínica: las alertas y alergias están a la vista antes de aplicar.
  await vet.getByRole('button', { name: '+ Registrar aplicación' }).click()
  const form = vet.getByRole('dialog')
  await expect(form.getByText(/Penicilina/)).toBeVisible()
  await form.getByRole('combobox', { name: 'Producto' }).click()
  await vet.getByRole('option', { name: `${product} (Vacuna)` }).click()
  await form.getByRole('combobox', { name: 'Protocolo' }).click()
  await vet.getByRole('option', { name: 'Anual' }).click()

  // 3. Registrar aplicación, lote, dosis y vía; el profesional lo pone el sistema. El refuerzo se acuerda a 3 días
  // para poder probar el aviso sin esperar un año.
  await form.getByLabel('Lote', { exact: true }).fill('L-35D')
  await form.getByLabel('Dosis (ej. 1 ml)').fill('1 ml')
  await form.getByLabel('Lugar del cuerpo').fill('Cuello')
  await form.getByLabel('Próximo refuerzo (opcional)').fill(inDays(3))
  await form.getByRole('button', { name: 'Guardar aplicación' }).click()
  const applications = vet.getByRole('list', { name: 'Aplicaciones' })
  const applied = applications.getByRole('listitem').filter({ hasText: product })
  await expect(applied).toContainText('1 ml · vía Subcutánea · Cuello · lote L-35D · Dra. Sofía Martínez')

  // 4. Emitir carné y certificado.
  const card = await vet.getByRole('link', { name: 'Carné PDF' }).getAttribute('href')
  const cardResponse = await vet.request.get(card!, { headers: { Referer: vet.url() } })
  expect(cardResponse.headers()['content-type']).toBe('application/pdf')

  // 5. El refuerzo queda programado.
  await expect(vet.getByRole('list', { name: 'Próximos refuerzos' }).getByRole('listitem').filter({ hasText: product })).toBeVisible()

  await vet.getByRole('button', { name: 'Certificado', exact: true }).click()
  await vet.getByRole('button', { name: 'Crear borrador' }).click()
  const documents = vet.getByRole('list', { name: 'Documentos del paciente' })
  await documents.getByRole('button', { name: 'Emitir' }).first().click()
  const link = documents.getByRole('link', { name: /Ver PDF/ }).first()
  const certificate = await vet.request.get((await link.getAttribute('href'))!, { headers: { Referer: vet.url() } })
  expect(certificate.headers()['content-type']).toBe('application/pdf')

  // 6. Enviar el recordatorio y ver el resultado en la lista de refuerzos.
  artisan('vms:preventive-reminders:run')
  artisan('vms:reminders:run')
  await director.getByRole('link', { name: 'Inicio' }).click()
  await director.getByRole('link', { name: 'Vacunas' }).click()
  const due = director.getByRole('list', { name: 'Refuerzos pendientes' }).getByRole('listitem').filter({ hasText: product })
  // Fuera del horario permitido de envío el correo queda en cola.
  await expect(due).toContainText(/Avisado por correo|Aviso por enviar/)
  await director.screenshot({ path: 'e2e/_tmp/flow-vaccination.png', fullPage: true })
})
