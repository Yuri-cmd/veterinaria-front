import { expect, test, type Page } from '@playwright/test'

// Escribe datos: crea un paciente, su admisión y su consulta con nombres y DNI al azar. Limpia la base de desarrollo después de correrlo.
function randomWord(): string {
  return Array.from({ length: 8 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('').replace(/^./, (letter) => letter.toUpperCase())
}

function randomDni(): string {
  return String(Math.floor(10_000_000 + Math.random() * 89_999_999))
}

async function login(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill('secreto-123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByRole('heading', { name: 'Panel clínico' })).toBeVisible()
}

test('el veterinario atiende desde la admisión: la consulta se guarda sola, se cierra y se corrige con una adenda', async ({ browser }) => {
  const pet = randomWord()
  const owner = `${randomWord()} ${randomWord()}`
  const dni = randomDni()

  // Recepción registra al paciente y su llegada.
  const reception = await (await browser.newContext()).newPage()
  await login(reception, 'recepcion@vms.test')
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
  await expect(reception.getByRole('dialog', { name: new RegExp(pet) })).toBeVisible()
  await reception.keyboard.press('Escape')

  await reception.getByRole('link', { name: 'Admisión' }).click()
  await reception.getByRole('button', { name: 'Registrar llegada' }).click()
  const arrival = reception.getByRole('dialog', { name: 'Registrar llegada' })
  await arrival.getByRole('radio', { name: 'Sin cita' }).click()
  await arrival.getByPlaceholder(/Busca por nombre/).fill(pet)
  await arrival.getByRole('button', { name: new RegExp(pet) }).click()
  await arrival.getByLabel('Motivo de la visita').fill('Vómitos desde ayer')
  await arrival.getByRole('button', { name: 'Registrar llegada' }).click()
  await expect(reception.getByRole('region', { name: 'En espera' }).getByText(pet)).toBeVisible()

  // El veterinario abre la admisión y pasa a la consulta.
  const vet = await (await browser.newContext()).newPage()
  await login(vet, 'vet@vms.test')
  await vet.getByRole('link', { name: 'Admisión' }).click()
  await vet.getByRole('button', { name: `Abrir admisión de ${pet}` }).click()
  await vet.getByRole('dialog', { name: 'Admisión' }).getByRole('button', { name: 'Atender en consulta' }).click()
  await expect(vet.getByRole('heading', { name: new RegExp(`${pet} · Consulta general`) })).toBeVisible()
  await expect(vet.getByLabel('Motivo de la consulta')).toHaveValue('Vómitos desde ayer')

  // Anamnesis: se guarda sola, sin pulsar nada.
  await vet.getByLabel('Síntomas').fill('Vomita después de comer')
  await expect(vet.getByText('Todo guardado')).toBeVisible({ timeout: 8000 })

  // Examen: todo empieza «no evaluado»; lo anormal exige describirlo.
  await vet.getByRole('tab', { name: 'Examen físico' }).click()
  await expect(vet.getByRole('radiogroup', { name: 'Resultado de Actitud' }).getByRole('radio', { name: 'No evaluado' })).toBeChecked()
  await vet.getByRole('radiogroup', { name: 'Resultado de Actitud' }).getByRole('radio', { name: 'Normal', exact: true }).click()
  await vet.getByRole('radiogroup', { name: 'Resultado de Digestivo' }).getByRole('radio', { name: 'Anormal' }).click()
  await vet.getByLabel('Hallazgo en Digestivo').fill('Abdomen sensible a la palpación')
  await expect(vet.getByText('Todo guardado')).toBeVisible({ timeout: 8000 })

  // Signos vitales de la consulta, con el botón «+».
  await vet.getByRole('button', { name: 'Registrar signos vitales' }).click()
  const vitals = vet.getByRole('dialog', { name: 'Registrar signos vitales' })
  await vitals.getByLabel('Peso (kg)').fill('12.5')
  await vitals.getByLabel('Temperatura (°C)').fill('39.1')
  await vitals.getByRole('button', { name: 'Guardar signos vitales' }).click()
  await expect(vet.getByText(/Temp\. 39\.1 °C/)).toBeVisible()

  // Evaluación. Aún no se puede cerrar: falta una evaluación.
  await vet.getByRole('tab', { name: 'Cierre' }).click()
  await expect(vet.getByText('Escribe la evaluación o impresión clínica.')).toBeVisible()
  await expect(vet.getByRole('button', { name: 'Cerrar consulta' })).toBeDisabled()
  await vet.getByRole('tab', { name: 'Evaluación y plan' }).click()
  await vet.getByLabel('Evaluación o impresión clínica').fill('Gastritis probable')
  // Diagnóstico del catálogo: se anota como presuntivo y el veterinario lo confirma; pasa a los problemas del paciente.
  await vet.getByRole('button', { name: 'Agregar diagnóstico' }).click()
  const picker = vet.getByRole('dialog', { name: 'Agregar diagnóstico' })
  await picker.getByLabel('Buscar diagnóstico').fill('gastritis')
  await picker.getByRole('button', { name: /^Gastritis/ }).click()
  await expect(vet.getByText('Presuntivo', { exact: true })).toBeVisible()
  await vet.getByRole('button', { name: 'Confirmar', exact: true }).click()
  await expect(vet.getByText('Confirmado', { exact: true })).toBeVisible()
  await expect(vet.getByRole('heading', { name: 'Problemas activos del paciente' })).toBeVisible()

  // Receta: borrador con posología estructurada (dosis por kilo con el peso registrado), emisión con número legal y anulación con motivo.
  await vet.getByRole('button', { name: 'Nueva receta' }).click()
  const recipe = vet.getByRole('dialog', { name: 'Nueva receta' })
  await recipe.getByLabel('Buscar medicamento').fill('amoxicilina')
  await recipe.getByRole('button', { name: /250 mg/ }).click()
  await recipe.getByLabel('Dosis', { exact: true }).fill('20')
  await recipe.getByRole('combobox', { name: 'Unidad de Amoxicilina' }).click()
  await vet.getByRole('option', { name: 'mg por kilo' }).click()
  await recipe.getByRole('combobox', { name: 'Vía de Amoxicilina' }).click()
  await vet.getByRole('option', { name: 'Oral' }).click()
  await expect(recipe.getByRole('status', { name: 'Cálculo de Amoxicilina' })).toContainText('tableta(s) de 250 mg')
  await vet.screenshot({ path: 'e2e/_tmp/dose-calculator.png' })
  await recipe.getByRole('button', { name: 'Guardar borrador' }).click()
  await expect(vet.getByText(/250 mg por toma/)).toBeVisible()
  await vet.getByRole('button', { name: 'Emitir receta' }).click()
  await expect(vet.getByText(/REC-\d{4}-\d{6}/)).toBeVisible()
  await expect(vet.getByRole('button', { name: 'Imprimir', exact: true })).toBeVisible()
  // Tratamiento: lo entregado y lo administrado se anotan aparte y nada se marca solo (C04).
  await expect(vet.getByText('Todavía no se registró ninguna entrega ni toma.')).toBeVisible()
  await vet.getByRole('button', { name: 'Registrar entrega' }).click()
  const delivery = vet.getByRole('dialog', { name: 'Registrar entrega' })
  await delivery.getByLabel('Cantidad').fill('14')
  await delivery.getByRole('button', { name: 'Guardar entrega' }).click()
  await expect(vet.getByText('Entregada', { exact: true })).toBeVisible()
  await expect(vet.getByText('Administrada', { exact: true })).toHaveCount(0)
  await vet.getByRole('button', { name: 'Registrar toma' }).click()
  await vet.getByRole('dialog', { name: 'Registrar toma' }).getByRole('button', { name: 'Guardar toma' }).click()
  await expect(vet.getByText('Administrada', { exact: true })).toBeVisible()
  await vet.getByRole('button', { name: 'Reacción adversa' }).click()
  const reaction = vet.getByRole('dialog', { name: 'Reacción adversa' })
  await reaction.getByRole('combobox', { name: 'Gravedad' }).click()
  await vet.getByRole('option', { name: 'Leve' }).click()
  await reaction.getByLabel('Qué le pasó').fill('Vómitos tras la primera toma')
  await reaction.getByRole('button', { name: 'Guardar' }).click()
  await expect(reaction).toBeHidden()
  await vet.getByRole('button', { name: 'Anular', exact: true }).click()
  const voidDialog = vet.getByRole('dialog', { name: 'Anular receta' })
  await voidDialog.getByLabel('Motivo de la anulación').fill('Error de dosis')
  await voidDialog.getByRole('button', { name: 'Anular receta' }).click()
  await expect(vet.getByText('Anulada: Error de dosis')).toBeVisible()

  // Plan de tratamiento: se crea, se anota cómo va y se suspende con motivo.
  await vet.getByRole('button', { name: 'Nuevo plan' }).click()
  await vet.getByLabel('Nombre del plan').fill('Reposo de la pata')
  await vet.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(vet.getByText('Reposo de la pata')).toBeVisible()
  await vet.getByRole('button', { name: 'Anotar seguimiento' }).click()
  await vet.getByLabel('Cómo va').fill('Camina mejor')
  await vet.getByRole('button', { name: 'Guardar', exact: true }).click()
  await vet.getByRole('button', { name: 'Suspender' }).click()
  await vet.getByLabel('Motivo', { exact: true }).fill('Ya no lo necesita')
  await vet.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(vet.getByText('Motivo: Ya no lo necesita')).toBeVisible()
  await vet.screenshot({ path: 'e2e/_tmp/treatment-plan.png', fullPage: true })
  await expect(vet.getByText('Todo guardado')).toBeVisible({ timeout: 8000 })

  // Cierre.
  await vet.getByRole('tab', { name: 'Cierre' }).click()
  await expect(vet.getByText('La consulta está completa. Escribe el resumen y ciérrala.')).toBeVisible()
  await vet.getByLabel('Resumen de la atención').fill('Gastritis leve, dieta blanda por tres días')
  await vet.getByRole('button', { name: 'Cerrar consulta' }).click()
  await expect(vet.getByText(/Consulta cerrada el/)).toBeVisible()
  await expect(vet.getByLabel('Síntomas')).toHaveCount(0)

  // Cerrada: ya no se edita (los campos quedan deshabilitados) y se corrige con una adenda.
  await vet.getByRole('tab', { name: 'Motivo y anamnesis' }).click()
  await expect(vet.getByLabel('Síntomas')).toBeDisabled()
  await vet.getByRole('tab', { name: 'Cierre' }).click()
  await vet.getByRole('button', { name: 'Agregar una adenda' }).click()
  const addendum = vet.getByRole('dialog', { name: 'Nueva adenda' })
  await addendum.getByLabel('Motivo de la adenda').fill('Error en el resumen')
  await addendum.getByLabel('Qué se corrige o se agrega').fill('La dieta blanda es por cinco días, no tres.')
  await addendum.getByRole('button', { name: 'Guardar adenda' }).click()
  await expect(vet.getByText('La dieta blanda es por cinco días, no tres.')).toBeVisible()
  await expect(vet.getByRole('heading', { name: 'Adendas (1)' })).toBeVisible()

  // Historia clínica del paciente: resumen, línea de tiempo con filtros y vuelta a la consulta.
  await vet.getByRole('button', { name: 'Ver historia del paciente' }).click()
  await expect(vet.getByRole('heading', { name: `Historia clínica de ${pet}` })).toBeVisible()
  await expect(vet.getByText(/Temp\. 39\.1 °C/)).toBeVisible()
  await expect(vet.getByRole('heading', { name: 'Problemas activos' })).toBeVisible()
  // La receta de esta consulta se anuló arriba: no cuenta como medicación en curso.
  await expect(vet.getByRole('heading', { name: 'Medicación activa' })).toBeVisible()
  await expect(vet.getByText('Sin medicación en curso.')).toBeVisible()
  await expect(vet.getByRole('img', { name: /Curva de peso: 1 pesajes, el último de 12.5 kg/ })).toBeVisible()
  const timeline = vet.getByRole('list', { name: 'Eventos del paciente' })
  await expect(timeline.getByText('Gastritis · Confirmado')).toBeVisible()
  await expect(timeline.getByText('Anulada', { exact: true })).toBeVisible()
  await vet.getByLabel('Diagnóstico', { exact: true }).fill('leptospirosis')
  await expect(vet.getByText('Nada coincide con esos filtros.')).toBeVisible()
  await vet.getByRole('button', { name: 'Quitar filtros' }).click()
  await vet.getByRole('combobox', { name: 'Profesional' }).click()
  await vet.getByRole('option', { name: /Sofía Martínez/ }).click()
  await expect(timeline.getByText('Gastritis · Confirmado')).toBeVisible()
  await vet.getByRole('button', { name: 'Exportar historia' }).click()
  const exportDialog = vet.getByRole('dialog', { name: 'Exportar historia clínica' })
  await expect(exportDialog.getByRole('button', { name: 'Exportar', exact: true })).toBeDisabled()
  await exportDialog.getByRole('button', { name: 'Cancelar' }).click()
  await vet.screenshot({ path: 'e2e/_tmp/history.png' })
  await expect(timeline.getByText('Gastritis · Confirmado')).toBeVisible()

  // Queda en el listado de consultas cerradas.
  await vet.getByRole('button', { name: 'Volver a las consultas' }).click()
  await vet.getByRole('radio', { name: 'Cerradas' }).click()
  await expect(vet.getByRole('list', { name: 'Consultas' }).getByText(new RegExp(pet))).toBeVisible()

  // Segunda consulta del mismo paciente: se copia de la anterior y queda señalado lo copiado.
  await vet.getByRole('list', { name: 'Consultas' }).getByRole('button', { name: `Ver la consulta de ${pet}` }).click()
  await vet.getByRole('button', { name: 'Ver historia del paciente' }).click()
  await vet.getByRole('button', { name: 'Iniciar consulta' }).click()
  await vet.getByRole('button', { name: 'Copiar de la última consulta' }).click()
  await expect(vet.getByText(/Copiado de CON-/)).toBeVisible()
})
