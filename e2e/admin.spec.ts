import { expect, test } from '@playwright/test'

// Solo lectura: recorre Administración con datos sembrados y no modifica nada, para que pueda repetirse.
test('el administrador recorre las tres secciones de Administración', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill('dev@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Administración' }).click()
  await expect(page.getByRole('heading', { name: 'Administración' })).toBeVisible()

  // Mi clínica es la sección inicial: horario, áreas, recursos y feriados, una vista a la vez.
  await expect(page.getByRole('heading', { name: 'Horario de atención' })).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Lunes: abierto' })).toBeVisible()
  await page.getByRole('tab', { name: 'Áreas' }).click()
  await expect(page.getByRole('heading', { name: 'Áreas' })).toBeVisible()
  await page.getByRole('button', { name: 'Nueva área' }).click()
  await expect(page.getByRole('form', { name: 'Nueva área' })).toBeVisible()
  await expect(page.getByLabel('Código')).toHaveCount(0)
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('form', { name: 'Nueva área' })).toBeHidden()
  await page.getByRole('tab', { name: 'Recursos' }).click()
  await expect(page.getByRole('heading', { name: 'Recursos' })).toBeVisible()
  await page.getByRole('tab', { name: 'Feriados' }).click()
  await expect(page.getByRole('cell', { name: 'Navidad' })).toBeVisible()
  await expect(page.getByRole('form', { name: 'Nuevo día no laborable' })).toBeVisible()

  await page.getByRole('tab', { name: 'Equipo' }).click()
  await expect(page.getByText('dev@vms.test')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nuevo usuario' })).toBeVisible()
  await page.getByRole('tab', { name: 'Roles y permisos' }).click()
  await page.getByRole('combobox', { name: 'Rol' }).click()
  await page.getByRole('option', { name: 'Administración de la clínica' }).click()
  await expect(page.getByText(/solo lectura/i)).toBeVisible()
  await page.getByRole('tab', { name: 'Personal' }).click()
  await expect(page.getByRole('table', { name: 'Personal de la clínica' }).or(page.getByText('No hay personal registrado.'))).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nuevo personal' })).toBeVisible()

  await page.getByRole('tab', { name: 'Catálogos' }).click()
  await page.getByRole('combobox', { name: /catálogo/i }).click()
  await page.getByRole('option', { name: 'Especies' }).click()
  await expect(page.getByRole('cell', { name: 'Perro' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Renombrar' }).first()).toBeVisible()
})
