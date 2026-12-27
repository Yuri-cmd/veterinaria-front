import { expect, test } from '@playwright/test'

// Escribe datos: crea un servicio de prueba con nombre al azar (no se puede borrar, solo desactivar).
test('el administrador crea un servicio de la agenda, cambia su duración y lo desactiva', async ({ page }) => {
  const name = `Prueba E2E ${Array.from({ length: 6 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('')}`

  await page.goto('/login')
  await page.getByLabel('Correo').fill('dev@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Administración' }).click()
  await page.getByRole('tab', { name: 'Agenda' }).click()
  await expect(page.getByText('Consulta general').first()).toBeVisible()

  await page.getByRole('button', { name: 'Nuevo servicio' }).click()
  const form = page.getByRole('form', { name: 'Nuevo servicio' })
  await form.getByLabel('Nombre').fill(name)
  await form.getByLabel('Duración (minutos)').fill('45')
  await form.getByLabel('Preparación después (minutos)').fill('10')
  await form.getByRole('button', { name: 'Guardar' }).click()
  const row = page.getByRole('row').filter({ hasText: name })
  await expect(row).toContainText('45 min')
  await expect(row).toContainText('+ 10 de preparación')

  // Un nombre repetido se explica bajo el campo.
  await page.getByRole('button', { name: 'Nuevo servicio' }).click()
  const repeated = page.getByRole('form', { name: 'Nuevo servicio' })
  await repeated.getByLabel('Nombre').fill(name)
  await repeated.getByRole('button', { name: 'Guardar' }).click()
  await expect(repeated.getByText('Ya existe un servicio con ese nombre.')).toBeVisible()
  await repeated.getByRole('button', { name: 'Cancelar' }).click()

  // Cambia la duración y lo desactiva.
  await page.getByRole('button', { name: `Editar ${name}` }).click()
  const edit = page.getByRole('form', { name: `Editar servicio ${name}` })
  await edit.getByLabel('Duración (minutos)').fill('60')
  await edit.getByRole('checkbox', { name: 'Servicio activo' }).uncheck()
  await edit.getByRole('button', { name: 'Guardar' }).click()
  await expect(row).toContainText('60 min')
  await expect(row).toContainText('Inactivo')
})
