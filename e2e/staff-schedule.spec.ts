import { expect, test } from '@playwright/test'

// Escribe datos: crea una persona de prueba con DNI al azar. La base de desarrollo debe limpiarse después (ver README de e2e).
test('la administración define horario, ausencia y guardia de una persona del personal', async ({ page }) => {
  const dni = String(Math.floor(10000000 + Math.random() * 89999999))
  const nombre = `Prueba Horario ${dni}`

  await page.goto('/login')
  await page.getByLabel('Correo').fill('dev@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Administración' }).click()
  await page.getByRole('tab', { name: 'Equipo' }).click()
  await page.getByRole('tab', { name: 'Personal' }).click()
  await page.getByRole('button', { name: 'Nuevo personal' }).click()
  const form = page.getByRole('form', { name: /Nuevo personal|Registrar persona/ })
  await form.getByLabel('Nombre completo').fill(nombre)
  await form.getByRole('combobox', { name: 'Tipo de documento' }).click()
  await page.getByRole('option', { name: 'DNI' }).click()
  await form.getByLabel('Número de documento').fill(dni)
  while (await form.getByRole('button', { name: 'Siguiente' }).isVisible()) {
    await form.getByRole('button', { name: 'Siguiente' }).click()
  }
  await form.getByRole('button', { name: 'Registrar persona' }).click()

  await page.getByRole('button', { name: `Ver detalle de ${nombre}` }).click()
  const detalle = page.getByRole('region', { name: `Detalle de ${nombre}` })

  await expect(detalle).toBeVisible({ timeout: 15_000 })

  // Horario semanal: sin horario propio sigue el de la sede; al guardar uno, solo trabaja en esos tramos.
  await expect(detalle.getByText('Sin horario propio en esta sede')).toBeVisible({ timeout: 15_000 })
  await detalle.getByRole('switch', { name: 'Lunes: abierto' }).click()
  await detalle.getByRole('button', { name: 'Guardar horario' }).click()
  await expect(detalle.getByText('Horario guardado.')).toBeVisible()

  // Ausencia por días y su cancelación.
  await detalle.getByRole('tab', { name: 'Ausencias' }).click()
  const ausencia = detalle.getByRole('form', { name: 'Registrar ausencia' })
  await ausencia.getByLabel('Desde').fill('2027-06-01')
  await ausencia.getByLabel('Hasta').fill('2027-06-05')
  await ausencia.getByRole('button', { name: 'Registrar ausencia' }).click()
  await expect(detalle.getByText(/Vacaciones · 01\/06\/2027 al 05\/06\/2027/)).toBeVisible()
  await detalle.getByRole('button', { name: /Cancelar vacaciones del 01\/06\/2027/ }).click()
  await expect(detalle.getByText('Cancelada')).toBeVisible()

  // Guardia.
  await detalle.getByRole('tab', { name: 'Guardias' }).click()
  const guardia = detalle.getByRole('form', { name: 'Registrar guardia' })
  await guardia.getByLabel('Día').fill('2027-06-10')
  await guardia.getByLabel('De', { exact: true }).fill('20:00')
  await guardia.getByLabel('A', { exact: true }).fill('23:00')
  await guardia.getByRole('button', { name: 'Registrar guardia' }).click()
  await expect(detalle.getByText(/10\/06\/2027 · 20:00 a 23:00/)).toBeVisible()
})
