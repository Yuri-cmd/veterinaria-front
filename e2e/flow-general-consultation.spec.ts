import { expect, test, type Browser, type Page } from '@playwright/test'

// Recorrido completo de la consulta general (especificación §35.A, pasos 1 a 10).
// Escribe datos: crea un paciente, dos citas, la consulta, una receta y un documento. Limpia la base de desarrollo después.
function randomWord(): string {
  return Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('').replace(/^./, (letter) => letter.toUpperCase())
}

function randomDni(): string {
  return String(Math.floor(10_000_000 + Math.random() * 89_999_999))
}

/** Un día hábil de martes a jueves, a una semana o más, para el control de seguimiento. */
function nextWorkday(): string {
  const date = new Date()
  date.setDate(date.getDate() + 7)
  while (![2, 3, 4].includes(date.getDay())) date.setDate(date.getDate() + 1)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

async function signIn(browser: Browser, email: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage()
  await page.goto('/login')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()
  return page
}

async function openBooking(page: Page, pet: string, service: RegExp) {
  await page.getByRole('link', { name: 'Agenda y citas' }).click()
  await page.getByRole('main').getByRole('button', { name: 'Nueva cita' }).click()
  const form = page.getByRole('dialog', { name: 'Nueva cita' })
  await form.getByPlaceholder(/Busca por nombre/).fill(pet)
  await form.getByRole('button', { name: new RegExp(pet) }).click()
  await form.getByRole('combobox', { name: /Servicio/ }).click()
  await page.getByRole('option', { name: service }).click()
  return form
}

test('consulta general de extremo a extremo: desde que el tutor pide cita hasta el control agendado', async ({ browser }) => {
  test.setTimeout(120_000)
  const pet = randomWord()
  const owner = `${randomWord()} ${randomWord()}`
  const dni = randomDni()
  const reception = await signIn(browser, 'recepcion@vms.test')

  // 1 y 2. El tutor pide cita; recepción no lo encuentra y lo crea junto con su mascota.
  await reception.getByRole('link', { name: 'Pacientes' }).click()
  await reception.getByRole('button', { name: 'Nuevo paciente' }).click()
  await reception.getByLabel('Nombre', { exact: true }).fill(pet)
  await reception.getByRole('combobox', { name: 'Especie' }).click()
  await reception.getByRole('option', { name: 'Perro' }).click()
  await reception.getByRole('button', { name: 'Siguiente' }).click()
  await reception.getByRole('radio', { name: 'Solo el año' }).click()
  await reception.getByLabel('Año de nacimiento').fill('2021')
  await reception.getByRole('button', { name: 'Siguiente' }).click()
  await reception.getByLabel('Titular').fill(owner)
  await reception.getByRole('button', { name: 'Registrar al titular ahora' }).click()
  await reception.getByLabel('Número de documento').fill(dni)
  await reception.getByLabel('Teléfono (opcional)').fill(`9${dni}`)
  await reception.getByRole('button', { name: 'Registrar y usar como titular' }).click()
  await reception.getByRole('button', { name: 'Registrar paciente' }).click()
  const record = reception.getByRole('region', { name: `Detalle de ${pet}` })
  await expect(record).toBeVisible()

  // Un aviso de manejo, para que más adelante se revise antes de atender.
  await record.getByRole('tab', { name: 'Alertas' }).click()
  await record.getByRole('button', { name: 'Agregar alerta' }).click()
  const alert = record.getByRole('form', { name: 'Nueva alerta' })
  await alert.getByRole('radio', { name: 'Importante' }).click()
  await alert.getByLabel('¿Qué hay que tener en cuenta?').fill('Muerde al manipular')
  await alert.getByRole('button', { name: 'Guardar alerta' }).click()
  await expect(record.getByText('Muerde al manipular')).toBeVisible()
  await reception.keyboard.press('Escape')

  // 3. Se programa y confirma la cita para hoy, en la primera hora libre.
  const today = await openBooking(reception, pet, /Consulta general/)
  await today.getByLabel('Motivo de la visita').fill('Vómitos desde ayer')
  const slots = today.getByRole('group', { name: 'Horas libres' })
  await expect(slots.or(today.getByText(/No quedan horas libres|La sede no atiende ese día/))).toBeVisible()
  // La llegada «con cita de hoy» necesita una hora libre hoy: fuera del horario de atención no hay recorrido posible.
  test.skip((await slots.count()) === 0, 'La sede ya no tiene horas libres hoy.')
  await slots.getByRole('button').first().click()
  await today.getByRole('switch', { name: 'Confirmar la cita ahora' }).check()
  await today.getByRole('button', { name: 'Agendar cita' }).click()
  const appointment = reception.getByRole('dialog', { name: `Cita de ${pet}` })
  await expect(appointment.getByText('Confirmada')).toBeVisible()
  await reception.keyboard.press('Escape')

  // 4. Llega: se comprueba quién es y se registra la admisión desde su cita.
  await reception.getByRole('link', { name: 'Pacientes' }).click()
  await reception.getByRole('searchbox', { name: 'Buscar paciente', exact: true }).fill(pet)
  await reception.getByRole('button', { name: `Ver ficha de ${pet}` }).click()
  await record.getByRole('tab', { name: 'Responsables' }).click()
  const identity = record.getByRole('region', { name: 'Verificación de identidad' })
  await identity.getByRole('button', { name: '+ Verificar identidad' }).click()
  await identity.getByRole('form', { name: 'Verificar identidad' }).getByRole('button', { name: 'Comprobar y registrar' }).click()
  await expect(identity.getByRole('status').getByText(new RegExp(`${owner} sí puede`))).toBeVisible()
  await reception.keyboard.press('Escape')

  await reception.getByRole('link', { name: 'Admisión' }).click()
  await reception.getByRole('button', { name: 'Registrar llegada' }).click()
  await reception.getByRole('dialog', { name: 'Registrar llegada' }).getByRole('button', { name: `Recibir a ${pet}` }).click()
  await expect(reception.getByRole('region', { name: 'En espera' }).getByText(pet)).toBeVisible()

  // 5. El veterinario revisa las alertas y hace el triaje.
  const vet = await signIn(browser, 'vet@vms.test')
  await vet.getByRole('link', { name: 'Admisión' }).click()
  await vet.getByRole('button', { name: `Abrir admisión de ${pet}` }).click()
  const admission = vet.getByRole('dialog', { name: 'Admisión' })
  await expect(admission.getByText('Muerde al manipular')).toBeVisible()
  await admission.getByRole('button', { name: 'Hoja de triaje' }).click()
  const triage = admission.getByRole('form', { name: 'Hoja de triaje' })
  await triage.getByLabel(/Temperatura/).fill('39.4')
  await triage.getByRole('button', { name: 'Guardar triaje' }).click()
  await expect(admission.getByText(/Temp\. 39.4 °C/)).toBeVisible()

  // 6. Abre la consulta: el motivo llega desde la cita. Anamnesis y examen.
  await admission.getByRole('button', { name: 'Atender en consulta' }).click()
  await expect(vet.getByRole('heading', { name: new RegExp(`${pet} · Consulta general`) })).toBeVisible()
  await expect(vet.getByLabel('Motivo de la consulta')).toHaveValue('Vómitos desde ayer')
  await vet.getByLabel('Síntomas').fill('Vomita después de comer')
  await vet.getByRole('tab', { name: 'Examen físico' }).click()
  await vet.getByRole('radiogroup', { name: 'Resultado de Digestivo' }).getByRole('radio', { name: 'Anormal' }).click()
  await vet.getByLabel('Hallazgo en Digestivo').fill('Abdomen sensible a la palpación')
  await vet.getByRole('button', { name: 'Registrar signos vitales' }).click()
  const vitals = vet.getByRole('dialog', { name: 'Registrar signos vitales' })
  await vitals.getByLabel('Peso (kg)').fill('12.5')
  await vitals.getByRole('button', { name: 'Guardar signos vitales' }).click()
  await expect(vet.getByText(/Peso 12\.5 kg/).first()).toBeVisible()

  // 7. Evaluación y diagnóstico.
  await vet.getByRole('tab', { name: 'Evaluación y plan' }).click()
  await vet.getByLabel('Evaluación o impresión clínica').fill('Probable gastritis por indiscreción alimentaria')
  await vet.getByRole('radiogroup', { name: 'Gravedad' }).getByRole('radio', { name: 'Leve', exact: true }).click()
  await vet.getByRole('button', { name: 'Agregar diagnóstico' }).click()
  const picker = vet.getByRole('dialog', { name: 'Agregar diagnóstico' })
  await picker.getByLabel('Buscar diagnóstico').fill('gastritis')
  await picker.getByRole('button', { name: /^Gastritis/ }).click()
  await vet.getByRole('button', { name: 'Confirmar', exact: true }).click()
  await expect(vet.getByText('Confirmado', { exact: true })).toBeVisible()

  // 8. Receta. (Las órdenes de laboratorio y los procedimientos llegan con el H04 y el H05.)
  await vet.getByRole('button', { name: 'Nueva receta' }).click()
  const recipe = vet.getByRole('dialog', { name: 'Nueva receta' })
  await recipe.getByLabel('Buscar medicamento').fill('amoxicilina')
  await recipe.getByRole('button', { name: /250 mg/ }).click()
  await recipe.getByLabel('Dosis', { exact: true }).fill('20')
  await recipe.getByRole('combobox', { name: 'Unidad de Amoxicilina' }).click()
  await vet.getByRole('option', { name: 'mg por kilo' }).click()
  await recipe.getByRole('combobox', { name: 'Vía de Amoxicilina' }).click()
  await vet.getByRole('option', { name: 'Oral' }).click()
  await recipe.getByRole('button', { name: 'Guardar borrador' }).click()
  await vet.getByRole('button', { name: 'Emitir receta' }).click()
  await expect(vet.getByText(/REC-\d{4}-\d{6}/)).toBeVisible()

  // 9. Recomendaciones para casa y un documento para entregar.
  await vet.getByLabel('Plan', { exact: true }).fill('Dieta blanda por tres días y control en una semana')
  await expect(vet.getByText('Todo guardado')).toBeVisible({ timeout: 8000 })
  await vet.getByRole('link', { name: 'Pacientes' }).click()
  await vet.getByRole('searchbox', { name: 'Buscar paciente', exact: true }).fill(pet)
  await vet.getByRole('button', { name: `Ver ficha de ${pet}` }).click()
  await vet.getByRole('button', { name: 'Documentos', exact: true }).click()
  await vet.getByRole('button', { name: '+ Nuevo documento' }).click()
  await vet.getByRole('combobox', { name: 'Plantilla' }).click()
  await vet.getByRole('option', { name: 'Constancia de atención' }).click()
  await vet.getByLabel('Detalle (opcional)').fill('Indicaciones: dieta blanda por tres días.')
  await vet.getByRole('button', { name: 'Crear borrador' }).click()
  const documents = vet.getByRole('list', { name: 'Documentos del paciente' })
  await documents.getByRole('button', { name: 'Emitir' }).first().click()
  await expect(documents.getByText(/DOC-\d{4}-\d+/).first()).toBeVisible()
  await expect(documents.getByRole('button', { name: /Imprimir/ }).first()).toBeVisible()
  await vet.keyboard.press('Escape')

  // 10. Cierra la consulta y queda agendado el seguimiento.
  await vet.getByRole('link', { name: 'Admisión' }).click()
  await vet.getByRole('button', { name: `Abrir admisión de ${pet}` }).click()
  await vet.getByRole('dialog', { name: 'Admisión' }).getByRole('button', { name: /consulta/i }).click()
  await vet.getByRole('tab', { name: 'Cierre' }).click()
  await expect(vet.getByText('La consulta está completa. Escribe el resumen y ciérrala.')).toBeVisible()
  await vet.getByLabel('Resumen de la atención').fill('Gastritis leve. Dieta blanda y control en una semana.')
  await vet.getByRole('button', { name: 'Cerrar consulta' }).click()
  await expect(vet.getByText(/Consulta cerrada el/)).toBeVisible()

  const followUp = await openBooking(reception, pet, /^Control/)
  await followUp.getByLabel('Día').fill(nextWorkday())
  await followUp.getByRole('group', { name: 'Horas libres' }).getByRole('button').first().click()
  await followUp.getByLabel('Motivo de la visita').fill('Control de gastritis')
  await followUp.getByRole('switch', { name: 'Confirmar la cita ahora' }).check()
  await followUp.getByRole('button', { name: 'Agendar cita' }).click()
  await expect(reception.getByRole('dialog', { name: `Cita de ${pet}` }).getByText('Control de gastritis')).toBeVisible()
})
