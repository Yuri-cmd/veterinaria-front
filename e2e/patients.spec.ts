import { expect, test } from '@playwright/test'

function randomWord(): string {
  return Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('').replace(/^./, (letter) => letter.toUpperCase())
}

/** RUC válido de 11 dígitos: prefijo 20 + 8 dígitos al azar + dígito verificador (módulo 11) para no chocar entre corridas. */
function randomRuc(): string {
  const base = `20${String(Math.floor(10_000_000 + Math.random() * 89_999_999))}`
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const sum = base.split('').reduce((total, digit, index) => total + Number(digit) * weights[index], 0)
  return `${base}${(11 - (sum % 11)) % 10}`
}

function randomDni(): string {
  return String(Math.floor(10_000_000 + Math.random() * 89_999_999))
}

test('recepción registra un paciente con su titular nuevo en el mismo flujo, anota el peso y registra el fallecimiento', async ({ page }) => {
  const dni = randomDni()
  const owner = `${randomWord()} ${randomWord()}`
  const pet = randomWord()

  await page.goto('/login')
  await page.getByLabel('Correo').fill('recepcion@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Pacientes' }).click()
  await expect(page.getByRole('heading', { name: 'Pacientes', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Nuevo paciente' }).click()
  await page.getByLabel('Nombre', { exact: true }).fill(pet)
  await page.getByRole('combobox', { name: 'Especie' }).click()
  await page.getByRole('option', { name: 'Perro' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('radio', { name: 'Solo el año' }).click()
  await page.getByLabel('Año de nacimiento').fill('2021')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  // El titular no existe: se registra sin salir del alta del paciente.
  await page.getByLabel('Titular').fill(owner)
  await page.getByRole('button', { name: 'Registrar al titular ahora' }).click()
  await page.getByLabel('Número de documento').fill(dni)
  await page.getByLabel('Teléfono (opcional)').fill(`9${dni}`)
  await page.getByRole('button', { name: 'Registrar y usar como titular' }).click()
  await expect(page.getByText('Titular principal')).toBeVisible()
  await page.getByRole('button', { name: 'Registrar paciente' }).click()

  const detail = page.getByRole('region', { name: `Detalle de ${pet}` })
  await expect(detail).toBeVisible()
  await expect(detail.getByText(/PAC-\d+/)).toBeVisible()
  await expect(detail.getByText(/aprox\./)).toBeVisible()

  // El buscador global de la barra superior lo encuentra por nombre y abre su ficha.
  await detail.getByRole('button', { name: 'Cerrar detalle' }).click()
  await expect(detail).toBeHidden()
  await page.getByRole('combobox', { name: 'Buscar paciente o cliente' }).fill(pet)
  await page.getByRole('option', { name: new RegExp(`${pet}.*PAC-`) }).click()
  await expect(page).toHaveURL(/\/pacientes\?ficha=/)
  await expect(detail).toBeVisible()

  await detail.getByRole('button', { name: 'Agregar peso' }).click()
  await detail.getByLabel('Peso (kg)').fill('12.5')
  await detail.getByRole('button', { name: 'Guardar peso' }).click()
  await expect(detail.getByText(/12[.,]5 kg/)).toBeVisible()

  await detail.getByRole('button', { name: 'Registrar fallecimiento' }).click()
  await detail.getByLabel('Fecha y hora').fill('2026-12-20T15:30')
  await detail.getByRole('button', { name: 'Confirmar fallecimiento' }).click()
  await expect(detail.getByText('Su expediente se conserva. No recibe citas, recetas ni recordatorios.')).toBeVisible()
  await expect(detail.getByRole('button', { name: 'Editar' })).toBeHidden()
  // Recepción no puede revertirlo: es de la dirección médica.
  await expect(detail.getByRole('button', { name: 'Revertir fallecimiento' })).toBeHidden()

  // Ya no sale entre los activos.
  await detail.getByRole('button', { name: 'Cerrar detalle' }).click()
  await page.getByRole('searchbox', { name: 'Buscar paciente', exact: true }).fill(pet)
  await expect(page.getByText('No se encontró ningún paciente con esa búsqueda.')).toBeVisible()
  await page.getByRole('button', { name: 'Fallecidos' }).click()
  await expect(page.getByRole('button', { name: `Ver ficha de ${pet}` })).toBeVisible()
})

test('recepción registra a una empresa como titular desde el alta del paciente', async ({ page }) => {
  const pet = randomWord()
  const company = `Agro ${randomWord()} SAC`

  await page.goto('/login')
  await page.getByLabel('Correo').fill('recepcion@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Pacientes' }).click()
  await page.getByRole('button', { name: 'Nuevo paciente' }).click()
  await page.getByLabel('Nombre', { exact: true }).fill(pet)
  await page.getByRole('combobox', { name: 'Especie' }).click()
  await page.getByRole('option', { name: 'Perro' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByLabel('Titular').fill(company)
  await page.getByRole('button', { name: 'Registrar al titular ahora' }).click()
  await page.getByRole('radio', { name: 'Empresa' }).click()
  // Un RUC con dígito verificador incorrecto lo rechaza el servidor y el mensaje sale bajo el campo.
  await page.getByLabel('RUC').fill('20123456789')
  await page.getByRole('button', { name: 'Registrar y usar como titular' }).click()
  await expect(page.getByText('El RUC no es válido.')).toBeVisible()
  // Con un RUC válido y único por corrida no se repite entre ejecuciones.
  await page.getByLabel('RUC').fill(randomRuc())
  await page.getByRole('button', { name: 'Registrar y usar como titular' }).click()
  await expect(page.getByText('Titular principal')).toBeVisible()
  await page.getByRole('button', { name: 'Registrar paciente' }).click()

  const detail = page.getByRole('region', { name: `Detalle de ${pet}` })
  await expect(detail).toBeVisible()
  await expect(detail.getByText(company)).toBeVisible()
})

test('el veterinario registra una alergia y un antecedente, los confirma y corrige un error', async ({ page }) => {
  const dni = randomDni()
  const owner = `${randomWord()} ${randomWord()}`
  const pet = randomWord()

  await page.goto('/login')
  await page.getByLabel('Correo').fill('vet@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Pacientes' }).click()
  await page.getByRole('button', { name: 'Nuevo paciente' }).click()
  await page.getByLabel('Nombre', { exact: true }).fill(pet)
  await page.getByRole('combobox', { name: 'Especie' }).click()
  await page.getByRole('option', { name: 'Perro' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByLabel('Titular').fill(owner)
  await page.getByRole('button', { name: 'Registrar al titular ahora' }).click()
  await page.getByLabel('Número de documento').fill(dni)
  await page.getByLabel('Teléfono (opcional)').fill(`9${dni}`)
  await page.getByRole('button', { name: 'Registrar y usar como titular' }).click()
  await page.getByRole('button', { name: 'Registrar paciente' }).click()

  const detail = page.getByRole('region', { name: `Detalle de ${pet}` })
  await expect(detail).toBeVisible()
  await detail.getByRole('tab', { name: 'Antecedentes y alergias' }).click()
  await expect(detail.getByText('Sin alergias registradas.', { exact: false })).toBeVisible()

  // Alergia a un medicamento, verificada por el propio veterinario.
  await detail.getByRole('button', { name: 'Agregar alergia' }).click()
  const alergia = detail.getByRole('form', { name: 'Nueva alergia' })
  await alergia.getByLabel('Medicamento o principio activo').fill('Penicilina')
  await alergia.getByRole('radio', { name: 'Grave' }).click()
  await alergia.getByLabel('¿Qué reacción tuvo? (opcional)').fill('Urticaria y vómitos')
  await alergia.getByRole('switch', { name: 'Ya lo verifiqué' }).click()
  await alergia.getByRole('button', { name: 'Guardar alergia' }).click()
  await expect(detail.getByText('Penicilina')).toBeVisible()
  await expect(detail.getByText(/Confirmado por .* el /)).toBeVisible()

  // Antecedente sin verificar: queda «sin confirmar» y luego se confirma.
  await detail.getByRole('button', { name: 'Agregar antecedente' }).click()
  const antecedente = detail.getByRole('form', { name: 'Nuevo antecedente' })
  await antecedente.getByLabel('¿De qué se trata?').fill('Cirugía de cadera')
  await antecedente.getByRole('button', { name: 'Guardar antecedente' }).click()
  const tarjeta = detail.getByRole('listitem').filter({ hasText: 'Cirugía de cadera' })
  await expect(tarjeta.getByText(/Sin confirmar/)).toBeVisible()
  await tarjeta.getByRole('button', { name: 'Confirmar' }).click()
  await expect(tarjeta.getByText(/Confirmado por/)).toBeVisible()

  // Un error de registro no se borra: se marca con su motivo y se puede ver aparte.
  await tarjeta.getByRole('button', { name: 'Fue un error' }).click()
  await tarjeta.getByLabel('¿Por qué se marca como error?').fill('Era de otro paciente')
  await tarjeta.getByRole('button', { name: 'Marcar como error' }).click()
  await expect(detail.getByText('Cirugía de cadera')).toBeHidden()
  await detail.getByRole('button', { name: /Ver resueltos y corregidos/ }).click()
  await expect(detail.getByText('Registrado por error')).toBeVisible()
  await expect(detail.getByText('Motivo: Era de otro paciente')).toBeVisible()

  // El resumen de la ficha avisa de la alergia vigente.
  await detail.getByRole('tab', { name: 'Resumen' }).click()
  await expect(detail.getByRole('list', { name: 'Alertas del paciente' }).getByText('Alergia: Penicilina')).toBeVisible()

  // Resumen de emergencia: a quién llamar y lo que no se debe pasar por alto.
  await detail.getByRole('tab', { name: 'Emergencia' }).click()
  const emergencia = detail.getByRole('region', { name: 'Resumen de emergencia' })
  await expect(emergencia.getByText('Penicilina', { exact: true })).toBeVisible()
  await expect(emergencia.getByText('Grave', { exact: true })).toBeVisible()
  await expect(emergencia.getByText(owner, { exact: false })).toBeVisible()
  await expect(emergencia.locator('a[href^="tel:"]')).toBeVisible()

  // Etiqueta con QR para imprimir: clínica, nombre, código y el enlace a la ficha.
  await detail.getByRole('button', { name: 'Imprimir etiqueta' }).click()
  const etiqueta = page.locator('iframe[aria-hidden="true"]')
  await expect(etiqueta).toHaveAttribute('srcdoc', /<svg/)
  await expect(etiqueta).toHaveAttribute('srcdoc', new RegExp(pet))
  await expect(etiqueta).toHaveAttribute('srcdoc', /PAC-\d+/)
})

test('recepción avisa de un riesgo de manejo y todos lo ven en la ficha y en la lista', async ({ page }) => {
  const dni = randomDni()
  const owner = `${randomWord()} ${randomWord()}`
  const pet = randomWord()

  await page.goto('/login')
  await page.getByLabel('Correo').fill('recepcion@vms.test')
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()

  await page.getByRole('link', { name: 'Pacientes' }).click()
  await page.getByRole('button', { name: 'Nuevo paciente' }).click()
  await page.getByLabel('Nombre', { exact: true }).fill(pet)
  await page.getByRole('combobox', { name: 'Especie' }).click()
  await page.getByRole('option', { name: 'Perro' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByLabel('Titular').fill(owner)
  await page.getByRole('button', { name: 'Registrar al titular ahora' }).click()
  await page.getByLabel('Número de documento').fill(dni)
  await page.getByLabel('Teléfono (opcional)').fill(`9${dni}`)
  await page.getByRole('button', { name: 'Registrar y usar como titular' }).click()
  await page.getByRole('button', { name: 'Registrar paciente' }).click()

  const detail = page.getByRole('region', { name: `Detalle de ${pet}` })
  await expect(detail).toBeVisible()
  // Recepción no ve información clínica: no tiene la pestaña de antecedentes.
  await expect(detail.getByRole('tab', { name: 'Antecedentes y alergias' })).toBeHidden()

  await detail.getByRole('tab', { name: 'Alertas' }).click()
  await detail.getByRole('button', { name: 'Agregar alerta' }).click()
  const form = detail.getByRole('form', { name: 'Nueva alerta' })
  await form.getByRole('radio', { name: 'Importante' }).click()
  await form.getByLabel('¿Qué hay que tener en cuenta?').fill('Muerde al manipular')
  await form.getByRole('button', { name: 'Guardar alerta' }).click()
  await expect(detail.getByText('Muerde al manipular')).toBeVisible()

  // El resumen de la ficha lo muestra y la pestaña cuenta las alertas.
  await detail.getByRole('tab', { name: 'Alertas (1)' }).click()
  await detail.getByRole('tab', { name: 'Resumen' }).click()
  await expect(detail.getByRole('list', { name: 'Alertas del paciente' }).getByText('Muerde al manipular')).toBeVisible()

  // La lista de pacientes marca al paciente.
  await detail.getByRole('button', { name: 'Cerrar detalle' }).click()
  await page.getByRole('searchbox', { name: 'Buscar paciente', exact: true }).fill(pet)
  const fila = page.getByRole('row').filter({ hasText: pet })
  await expect(fila.getByText('Importante')).toBeVisible()

  // Resolverla la quita de las alertas vigentes y de la lista.
  await fila.getByRole('button', { name: `Ver ficha de ${pet}` }).click()
  await detail.getByRole('tab', { name: /^Alertas/ }).click()
  await detail.getByRole('button', { name: 'Marcar resuelta' }).click()
  await expect(detail.getByText('No hay avisos vigentes.')).toBeVisible()
  await detail.getByRole('button', { name: 'Cerrar detalle' }).click()
  await expect(page.getByRole('row').filter({ hasText: pet }).getByText('Importante')).toBeHidden()
})
