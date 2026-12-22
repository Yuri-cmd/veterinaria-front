import { expect, test, type Page } from '@playwright/test'

const DEV_EMAIL = 'dev@vms.test'
const DEV_PASSWORD = 'secreto-123'

async function entrar(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(DEV_PASSWORD)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()
}


test.describe('acceso', () => {
  test('sin sesión, una ruta privada lleva al login y recuerda el destino', async ({ page }) => {
    await page.goto('/403')

    await expect(page).toHaveURL(/\/login\?next=%2F403$/)
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
  })

  test('una contraseña incorrecta muestra un mensaje genérico y no deja entrar', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Correo').fill(DEV_EMAIL)
    await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta')
    await page.getByRole('button', { name: 'Ingresar' }).click()

    await expect(page.getByRole('alert')).toContainText('Las credenciales no son correctas.')
    await expect(page).toHaveURL(/\/login/)
  })

  test('inicia sesión, vuelve al destino pedido y cierra sesión', async ({ page }) => {
    await page.goto('/403')
    await page.getByLabel('Correo').fill(DEV_EMAIL)
    await page.getByLabel('Contraseña', { exact: true }).fill(DEV_PASSWORD)
    await page.getByRole('button', { name: 'Ingresar' }).click()

    await expect(page).toHaveURL(/\/403$/)
    await expect(page.getByRole('heading', { name: 'No tienes acceso a esta sección' })).toBeVisible()

    await page.goto('/')
    await expect(page.getByText('Usuario de desarrollo')).toBeVisible()

    await page.reload()
    await expect(page.getByText('Usuario de desarrollo')).toBeVisible()

    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(page).toHaveURL(/\/login/)

    await page.goto('/')
    await expect(page).toHaveURL(/\/login/)
  })
})

test.describe('menú por permisos y sede activa', () => {
  test('recepción solo ve agenda y pacientes, y una ruta sin permiso da 403', async ({ page }) => {
    await entrar(page, 'recepcion@vms.test')

    const menu = page.getByRole('navigation', { name: 'Módulos' })
    await expect(menu.getByRole('link', { name: 'Agenda y citas' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Pacientes' })).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Laboratorio' })).toHaveCount(0)
    await expect(menu.getByRole('link', { name: 'Auditoría' })).toHaveCount(0)

    await page.goto('/auditoria')
    await expect(page.getByRole('heading', { name: 'No tienes acceso a esta sección' })).toBeVisible()
  })

  test('la veterinaria con dos sedes cambia de sede y la elección se recuerda al recargar', async ({ page }) => {
    await entrar(page, 'vet@vms.test')

    const selector = page.getByRole('combobox', { name: 'Sede activa' })
    await expect(selector).toContainText('Sede')
    await selector.click()
    await page.getByRole('option', { name: 'Sede Norte' }).click()
    await expect(selector).toContainText('Sede Norte')
    await expect(page.getByText(/hoy en Sede Norte/)).toBeVisible()

    await page.reload()
    await expect(page.getByRole('combobox', { name: 'Sede activa' })).toContainText('Sede Norte')
    await expect(page.getByText(/hoy en Sede Norte/)).toBeVisible()
  })

  test('el menú móvil se abre, navega y se cierra', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await entrar(page, 'recepcion@vms.test')

    await expect(page.getByRole('navigation', { name: 'Módulos' })).toBeHidden()
    await page.getByRole('button', { name: 'Abrir menú de navegación' }).click()
    await page.getByRole('link', { name: 'Pacientes' }).click()

    await expect(page.getByRole('heading', { name: 'Pacientes' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Módulos' })).toBeHidden()
  })
})
test.describe('auditoría', () => {
  test('el auditor consulta cambios y eventos de seguridad, y filtra', async ({ page }) => {
    await entrar(page, 'auditor@vms.test')
    await page.getByRole('link', { name: 'Auditoría' }).click()

    await expect(page.getByRole('heading', { name: 'Auditoría' })).toBeVisible()
    const table = page.getByRole('table')
    await expect(table.getByRole('row').nth(1)).toBeVisible()
    // Ninguna acción cruda del backend: todo se muestra en español.
    await expect(table).not.toContainText('role.attached')

    await page.getByRole('tab', { name: 'Seguridad' }).click()
    await expect(page.getByRole('table').getByText('Inicio de sesión').first()).toBeVisible()

    await page.getByRole('combobox', { name: 'Severidad' }).click()
    await page.getByRole('option', { name: 'Advertencia' }).click()
    await expect(page.getByRole('table').getByText('Advertencia').first()).toBeVisible()
    await expect(page.getByRole('table').getByText('Informativo')).toHaveCount(0)
  })

  test('filtra por usuario y muestra roles y estado en español', async ({ page }) => {
    await entrar(page, 'auditor@vms.test')
    await page.getByRole('link', { name: 'Auditoría' }).click()
    const table = page.getByRole('table')

    // Las altas de usuarios de la demo asignan roles: se ven traducidos, no como códigos. Se filtra por la acción
    // para que el resultado no dependa de cuántos cambios recientes haya delante en la lista.
    await page.getByRole('combobox', { name: 'Acción' }).click()
    await page.getByRole('option', { name: 'Asignó rol' }).click()
    await expect(table.getByText('Laboratorio').first()).toBeVisible()
    await expect(table).not.toContainText('lab_technician')
    await expect(table).not.toContainText('receptionist')

    await page.getByRole('tab', { name: 'Seguridad' }).click()
    await page.getByRole('combobox', { name: 'Usuario' }).click()
    await page.getByRole('option', { name: 'Rosa Quispe' }).click()
    await expect(table.getByText('Inicio de sesión').first()).toBeVisible()
    await expect(table.getByRole('cell', { name: 'Rosa Quispe' }).first()).toBeVisible()
    await expect(table.getByRole('cell', { name: 'Dra. Sofía Martínez' })).toHaveCount(0)
  })

  test('recepción no puede entrar a Auditoría', async ({ page }) => {
    await entrar(page, 'recepcion@vms.test')

    await page.goto('/auditoria')
    await expect(page.getByRole('heading', { name: 'No tienes acceso a esta sección' })).toBeVisible()
  })
})
