import { createHmac } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'secreto-123'
const MAILPIT = 'http://127.0.0.1:8025/api/v1'

/** Código TOTP (RFC 6238: SHA-1, 6 dígitos, 30 s) igual al de una aplicación de autenticación. */
function totp(secret: string, stepOffset = 0): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = ''
  for (const char of secret.replace(/=+$/, '').toUpperCase()) {
    bits += alphabet.indexOf(char).toString(2).padStart(5, '0')
  }
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => Number.parseInt(byte, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + stepOffset))
  const hmac = createHmac('sha1', key).update(counter).digest()
  const offset = hmac[hmac.length - 1]! & 0xf
  const value = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000

  return value.toString().padStart(6, '0')
}

async function iniciarSesion(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Ingresar' }).click()
}

test.describe('recuperación de contraseña', () => {
  test('el enlace del correo permite elegir una contraseña nueva y solo sirve una vez', async ({ page, request }) => {
    await request.delete(`${MAILPIT}/messages`)

    await page.goto('/login')
    await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click()
    await expect(page.getByRole('heading', { name: 'Recuperar contraseña' })).toBeVisible()
    await page.getByLabel('Correo').fill('auditor@vms.test')
    await page.getByRole('button', { name: 'Enviar enlace' }).click()
    await expect(page.getByRole('status')).toContainText('enlace')

    // El correo sale después de responder: se espera a que llegue a Mailpit.
    await expect
      .poll(async () => ((await (await request.get(`${MAILPIT}/messages`)).json()) as { total: number }).total, { timeout: 20_000 })
      .toBeGreaterThan(0)
    const list = (await (await request.get(`${MAILPIT}/messages`)).json()) as { messages: { ID: string }[] }
    const message = (await (await request.get(`${MAILPIT}/message/${list.messages[0]!.ID}`)).json()) as { Text: string }
    const link = message.Text.match(/http:\/\/127\.0\.0\.1:5173\/restablecer-contrasena\?[^\s>)]+/)?.[0]
    expect(link, 'el correo trae el enlace de restablecimiento').toBeTruthy()

    await page.goto(link!.replaceAll('&amp;', '&'))
    await expect(page.getByRole('heading', { name: 'Nueva contraseña' })).toBeVisible()
    // Se vuelve a poner la misma contraseña de desarrollo para no alterar los datos locales.
    await page.getByLabel('Contraseña nueva').fill(PASSWORD)
    await page.getByLabel('Repite la contraseña').fill(PASSWORD)
    await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
    await expect(page.getByRole('status')).toContainText('Tu contraseña se actualizó.')

    await page.getByRole('link', { name: 'Ir a iniciar sesión' }).click()
    await iniciarSesion(page, 'auditor@vms.test')
    await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

    // El mismo enlace ya no sirve.
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await page.goto(link!.replaceAll('&amp;', '&'))
    await page.getByLabel('Contraseña nueva').fill(PASSWORD)
    await page.getByLabel('Repite la contraseña').fill(PASSWORD)
    await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
    await expect(page.getByRole('alert')).toContainText('El enlace no es válido o venció')
  })

  test('un enlace incompleto ofrece pedir uno nuevo', async ({ page }) => {
    await page.goto('/restablecer-contrasena')

    await expect(page.getByRole('alert')).toContainText('El enlace no es válido')
    await expect(page.getByRole('link', { name: 'Solicitar un enlace nuevo' })).toBeVisible()
  })
})

test.describe('verificación en dos pasos', () => {
  test('se activa, se exige al iniciar sesión (código y recuperación) y se desactiva', async ({ page }) => {
    await iniciarSesion(page, 'laboratorio@vms.test')
    await page.getByRole('link', { name: 'Seguridad' }).click()
    await expect(page.getByRole('heading', { name: 'Seguridad de la cuenta' })).toBeVisible()

    // Alta: contraseña → QR y clave → código del autenticador.
    await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Continuar' }).click()
    await expect(page.getByRole('img', { name: /Código QR/ })).toBeVisible()
    const secret = (await page.locator('code').innerText()).trim()
    await page.getByLabel('Código de 6 dígitos').fill(totp(secret))
    await page.getByRole('button', { name: 'Activar' }).click()

    // Los códigos de recuperación se muestran una vez y no se avanza sin confirmarlo.
    await expect(page.getByRole('heading', { name: 'Guarda tus códigos de recuperación' })).toBeVisible()
    const recovery = await page.locator('section[aria-labelledby="codigos-titulo"] li').allInnerTexts()
    expect(recovery).toHaveLength(10)
    await expect(page.getByRole('button', { name: 'Listo' })).toBeDisabled()
    await page.getByLabel('Ya guardé mis códigos en un lugar seguro').check()
    await page.getByRole('button', { name: 'Listo' }).click()
    await expect(page.getByText('Activada')).toBeVisible()

    // Acceso con código del autenticador (el del periodo siguiente: el de la confirmación no se reutiliza).
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await iniciarSesion(page, 'laboratorio@vms.test')
    await expect(page.getByRole('heading', { name: 'Verificación en dos pasos' })).toBeVisible()
    await page.getByLabel('Código de verificación').fill('000000')
    await page.getByRole('button', { name: 'Verificar' }).click()
    await expect(page.getByRole('alert')).toContainText('El código no es correcto.')
    await page.getByLabel('Código de verificación').fill(totp(secret, 1))
    await page.getByRole('button', { name: 'Verificar' }).click()
    await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

    // Acceso con un código de recuperación.
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await iniciarSesion(page, 'laboratorio@vms.test')
    await page.getByRole('button', { name: 'Usar un código de recuperación' }).click()
    await page.getByLabel('Código de recuperación').fill(recovery[0]!)
    await page.getByRole('button', { name: 'Verificar' }).click()
    await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

    // Desactivar deja la cuenta como estaba y vuelve a ofrecer la activación.
    await page.getByRole('link', { name: 'Seguridad' }).click()
    await page.getByRole('button', { name: 'Desactivar' }).click()
    await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
    await page.getByLabel('Código de tu aplicación o de recuperación').fill(recovery[1]!)
    await page.getByRole('button', { name: 'Desactivar' }).last().click()
    await expect(page.getByRole('form', { name: 'Activar verificación en dos pasos' })).toBeVisible()
  })
})
