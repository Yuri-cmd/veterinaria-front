import { defineConfig } from '@playwright/test'

/**
 * Pruebas E2E en un navegador real. Requieren el backend en http://127.0.0.1:8000
 * (`php artisan serve`) con la base sembrada (`php artisan migrate --seed`).
 * Usan el Chrome instalado en la máquina, así no hace falta descargar navegadores.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5173',
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5173',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: true,
  },
})
