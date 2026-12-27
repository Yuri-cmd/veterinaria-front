import { expect, test } from '@playwright/test'

/** Un día de martes a jueves, a dos semanas o más, para no chocar con citas de otras pruebas. */
function farWorkday(): string {
  const date = new Date()
  date.setDate(date.getDate() + 21)
  while (![2, 3, 4].includes(date.getDay())) date.setDate(date.getDate() + 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

// Escribe datos: crea un bloqueo con un motivo al azar y lo quita (queda en el historial).
test('el administrador bloquea un recurso, lo ve programado y lo quita', async ({ page }) => {
  const reason = `Prueba E2E ${Array.from({ length: 6 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('')}`
  const day = farWorkday()

  await page.goto('/login')
  await page.getByLabel('Correo').fill('dev@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Administración' }).click()
  await page.getByRole('tab', { name: 'Agenda' }).click()
  await page.getByRole('tab', { name: 'Bloqueos' }).click()
  await page.getByRole('button', { name: 'Nuevo bloqueo' }).click()

  const form = page.getByRole('form', { name: 'Nuevo bloqueo' })
  await form.getByRole('combobox', { name: 'Recurso' }).click()
  await page.getByRole('option').first().click()
  await form.getByLabel('Desde el día').fill(day)
  await form.getByLabel('Hasta el día').fill(day)
  await form.getByLabel('Motivo').fill(reason)
  await form.getByRole('button', { name: 'Bloquear' }).click()

  const row = page.getByRole('row').filter({ hasText: reason })
  await expect(row).toContainText('Programado')
  await expect(row).toContainText('09:00')

  await row.getByRole('button', { name: /Quitar el bloqueo/ }).click()
  await expect(row).toBeHidden()

  // Queda en el historial, marcado como quitado.
  await page.getByRole('checkbox', { name: 'Ver también los bloqueos quitados' }).check()
  await expect(page.getByRole('row').filter({ hasText: reason })).toContainText('Quitado')
})
