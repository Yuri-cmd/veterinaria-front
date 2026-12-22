import { expect, test, type Browser, type Page } from '@playwright/test'

const PASSWORD = 'secreto-123'
const EMAIL = 'vet@vms.test'
const PIN = '482915'

async function iniciarSesion(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Correo').fill(EMAIL)
  await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()
}

/** Abre un "dispositivo": un contexto aparte, con sus propias cookies, como otro navegador. */
async function nuevoDispositivo(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:5173' })
  const page = await context.newPage()
  await iniciarSesion(page)

  return page
}

async function cerrarSesion(page: Page) {
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page).toHaveURL(/\/login/)
}

test.describe('sesiones activas', () => {
  test('cerrar la sesión de otro dispositivo la deja fuera y pide la contraseña', async ({ browser }) => {
    const a = await nuevoDispositivo(browser)
    await a.goto('/seguridad')

    // Limpia sesiones viejas de ejecuciones anteriores para que el resultado no dependa de ellas.
    await expect(a.getByText('Este dispositivo')).toBeVisible()
    const demas = a.getByRole('button', { name: 'Cerrar las demás sesiones' })
    if (await demas.isVisible()) {
      await demas.click()
      await a.getByLabel('Confirma con tu contraseña').fill(PASSWORD)
      await a.getByRole('button', { name: 'Cerrar las demás', exact: true }).click()
      await expect(a.getByText(/Se cerr(ó|aron)/)).toBeVisible()
    }

    const b = await nuevoDispositivo(browser)
    await a.reload()
    await expect(a.getByText('Este dispositivo')).toHaveCount(1)
    const revocar = a.getByRole('button', { name: /Cerrar la sesión de/ })
    await expect(revocar).toHaveCount(1)

    // Con una contraseña equivocada no se cierra nada.
    await revocar.click()
    const formulario = a.getByRole('form', { name: /Cerrar la sesión de/ })
    await formulario.getByLabel('Confirma con tu contraseña').fill('equivocada-123')
    await formulario.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(a.getByText(/contraseña no es correcta|no coincide|incorrecta/i)).toBeVisible()
    await b.reload()
    await expect(b.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

    // Con la correcta, el otro dispositivo queda fuera.
    await formulario.getByLabel('Confirma con tu contraseña').fill(PASSWORD)
    await formulario.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(a.getByText('La sesión se cerró.')).toBeVisible()

    await b.reload()
    await expect(b).toHaveURL(/\/login/)

    await a.goto('/')
    await cerrarSesion(a)
    await a.context().close()
    await b.context().close()
  })
})

test.describe('PIN y bloqueo de pantalla', () => {
  test('con un PIN se bloquea y desbloquea la pantalla, y el bloqueo sobrevive a recargar', async ({ page }) => {
    await iniciarSesion(page)
    await page.goto('/seguridad')

    await page.getByRole('button', { name: /Configurar PIN|Cambiar PIN/ }).click()
    const form = page.getByRole('form', { name: 'Configurar PIN' })
    await form.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
    await form.getByLabel('PIN nuevo (6 números)').fill(PIN)
    await form.getByLabel('Repite el PIN').fill(PIN)
    await form.getByRole('button', { name: 'Guardar PIN' }).click()
    await expect(page.getByText('El PIN quedó guardado.')).toBeVisible()

    await page.getByRole('button', { name: 'Bloquear pantalla' }).click()
    await expect(page.getByRole('heading', { name: 'Pantalla bloqueada' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toHaveCount(0)

    // El bloqueo vive en el servidor: recargar no lo salta.
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Pantalla bloqueada' })).toBeVisible()

    await page.getByLabel('PIN', { exact: true }).fill('000000')
    await page.getByRole('button', { name: 'Desbloquear' }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Pantalla bloqueada' })).toBeVisible()

    await page.getByLabel('PIN', { exact: true }).fill(PIN)
    await page.getByRole('button', { name: 'Desbloquear' }).click()
    await expect(page.getByRole('heading', { name: 'Seguridad de la cuenta' })).toBeVisible()

    // Deja la cuenta como estaba: sin PIN.
    await page.getByRole('button', { name: 'Quitar PIN' }).click()
    await page.getByLabel('Confirma con tu contraseña').fill(PASSWORD)
    await page.getByRole('button', { name: 'Quitar PIN', exact: true }).last().click()
    await expect(page.getByText('Quitamos tu PIN.')).toBeVisible()

    await cerrarSesion(page)
  })

  test('sin PIN se desbloquea con la contraseña', async ({ page }) => {
    await iniciarSesion(page)
    await page.getByRole('button', { name: 'Bloquear pantalla' }).click()
    await expect(page.getByRole('heading', { name: 'Pantalla bloqueada' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Usar mi PIN' })).toHaveCount(0)

    await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Desbloquear' }).click()
    await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

    await cerrarSesion(page)
  })
})
