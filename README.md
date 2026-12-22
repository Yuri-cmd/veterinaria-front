# VMS – Frontend (React)

Cliente web del Sistema Integral de Gestión Veterinaria. React + TypeScript + Vite, organizado por capas (`app → features → entities → shared`) y diseño atómico en `shared/ui`.

## Requisitos
- Node 22 y npm 10.

## Levantar en local
```bash
npm install
npm run dev        # http://127.0.0.1:5173
```
El backend debe estar en http://127.0.0.1:8000 (`php artisan serve` en el repo del backend). Vite redirige `/api` y `/sanctum` al backend, así que el navegador usa un solo origen y la sesión por cookie funciona sin configurar CORS.

Usuario de desarrollo (lo crea `php artisan migrate --seed` en el backend): `dev@vms.test` / `secreto-123`.

## Comandos
```bash
npm run lint        # ESLint, incluye las reglas de dependencias entre capas
npm run typecheck   # TypeScript
npm run test        # Vitest + Testing Library
npm run test:e2e    # Playwright en Chrome (requiere backend en :8000 con la base sembrada y Mailpit en :8025)
npm run build       # compila para producción
npm run api:types   # regenera los tipos desde el OpenAPI del backend
```
`api:types` lee `../backend/storage/api/openapi.json`; el backend lo genera con `php artisan scramble:export --path=storage/api/openapi.json`.

## Reglas de arquitectura
- Una feature no importa de otra feature; `shared` no importa de capas superiores. ESLint lo bloquea.
- Componentes reutilizables: átomos → moléculas → organismos → plantillas → páginas.

Ver `docs/10-arquitectura-frontend.md` en el repositorio de documentación del proyecto.