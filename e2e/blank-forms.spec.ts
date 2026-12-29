import { expect, test } from '@playwright/test'

test('el veterinario imprime las hojas de contingencia de triaje y consulta', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill('vet@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  // La hoja se arma en un iframe oculto: se lee su contenido y se dibuja para revisarla.
  const sheet = async (button: string) => {
    await page.getByRole('button', { name: button }).click()
    const html = await page.locator('iframe[aria-hidden="true"]').last().getAttribute('srcdoc')
    expect(html).toContain('Hoja de contingencia')
    expect(html).toContain('Veterinaria Demo · Sede Central')
    return html ?? ''
  }
  await page.getByRole('link', { name: 'Admisión' }).click()
  const triage = await sheet('Hoja de triaje en blanco')
  await page.getByRole('link', { name: 'Historias clínicas' }).click()
  const consultation = await sheet('Imprimir hoja en blanco')

  await page.setViewportSize({ width: 794, height: 1123 })
  for (const [name, html] of [['triage', triage], ['consultation', consultation]]) {
    await page.setContent(html)
    await page.screenshot({ path: `e2e/_tmp/blank-${name}.png`, fullPage: true })
    await page.pdf({ path: `e2e/_tmp/blank-${name}.pdf`, preferCSSPageSize: true })
  }
})
