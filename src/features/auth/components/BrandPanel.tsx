import { Icon } from '../../../shared/ui'
import heroImage from '../assets/login-hero.jpg'

/** Panel de marca del acceso: identidad, fotografía y mensaje. Solo se ve en pantallas grandes. */
export function BrandPanel() {
  return (
    <>
      <header className="flex items-center gap-gutter-sm">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-container">
          <Icon name="pets" className="text-[22px] text-on-primary-container" />
        </div>
        <div className="flex flex-col">
          <span className="font-title text-title-md text-on-primary">VMS Veterinaria</span>
          <span className="font-label text-label-md text-on-primary-container">Gestión Clínica Integral</span>
        </div>
      </header>

      <div className="my-auto flex flex-col gap-gutter-lg">
        <div className="overflow-hidden rounded-xl border border-primary-container bg-primary-container">
          <img
            src={heroImage}
            alt="Médica veterinaria examinando con calma a un golden retriever en consulta"
            className="aspect-[4/3] w-full object-cover object-center"
          />
        </div>
        <div className="flex flex-col gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-balance text-on-primary">
            Cuidado preciso para cada paciente, en un solo lugar.
          </h2>
          <p className="font-body text-body-md text-pretty text-on-primary-container">
            Consulta historiales médicos, agenda de turnos y resultados de laboratorio desde cualquier consultorio de la
            clínica.
          </p>
        </div>
      </div>

      <footer className="flex items-center justify-between border-t border-primary-container pt-gutter-md">
        <span className="font-label text-label-md text-on-primary-container">Acceso seguro para personal clínico</span>
        <span className="font-mono text-mono-md tabular-nums text-on-primary-container">v{__APP_VERSION__}</span>
      </footer>
    </>
  )
}
