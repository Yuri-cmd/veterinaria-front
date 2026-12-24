import { expect, test } from '@playwright/test'

// Solo lectura: el personal de soporte ve las clínicas y abre el detalle de una, sin cambiar planes.
test('el soporte de la plataforma ve las clínicas y su plan', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill('plataforma@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()

  await page.getByRole('link', { name: 'Clínicas' }).click()
  await expect(page.getByRole('heading', { name: 'Clínicas' })).toBeVisible()
  await expect(page.getByRole('table', { name: 'Clínicas' })).toContainText('Veterinaria Demo')

  await page.getByRole('button', { name: 'Gestionar Veterinaria Demo' }).click()
  await expect(page.getByRole('region', { name: 'Plan' })).toContainText('Integral')
  await expect(page.getByRole('switch', { name: 'Laboratorio: activo' })).toBeVisible()
  await page.getByRole('button', { name: 'Volver a las clínicas' }).click()
  await expect(page.getByRole('table', { name: 'Clínicas' })).toBeVisible()

})

// No escribe nada: el alta se recorre completa con el RUC de la clínica demo, así que el servidor la rechaza y la pantalla vuelve al paso del RUC.
test('el soporte recorre el alta de una clínica y el RUC repetido se rechaza sin crear nada', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill('plataforma@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.getByRole('link', { name: 'Clínicas' }).click()

  await page.getByRole('button', { name: 'Nueva clínica' }).click()
  await page.getByLabel('Razón social').fill('Clínica de Prueba S.A.C.')
  await page.getByLabel('RUC').fill('20123456786')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByLabel('Nombre del administrador').fill('Persona de Prueba')
  await page.getByLabel('Correo del administrador').fill('prueba-e2e@clinica-prueba.test')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await expect(page.getByRole('radio', { name: /Profesional/ })).toBeChecked()
  await page.getByRole('button', { name: 'Crear clínica' }).click()

  await expect(page.getByText('Ya hay una clínica registrada con ese RUC.')).toBeVisible()
  await page.screenshot({ path: 'C:/Users/yurim/AppData/Local/Temp/claude/s/625337025944/scratchpad/onboarding.png' })
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('table', { name: 'Clínicas' })).toContainText('Veterinaria Demo')
})

