# Proyectos

Gestión de proyectos personales y freelance para una sola persona: qué toca ahora, qué se entrega y cuándo, y si un proyecto rinde. La especificación está en [`CLAUDE.md`](CLAUDE.md); las decisiones, en [`docs/decisiones.md`](docs/decisiones.md); el diseño, en [`docs/diseno.md`](docs/diseno.md).

> **Estado:** etapa 2 terminada (dependencias con cascada y deshacer, Gantt, vista por semanas en el móvil y línea de tiempo). Antes de la etapa 3, usarlo con un proyecto real.

## ⚠️ Seguridad: no tiene login

Quien pueda abrir la aplicación puede ver y cambiar todo. Por eso escucha solo en `127.0.0.1`. En el servidor, publícala en la IP de tu VPN (Tailscale) con `APP_BIND`, o pon delante un proxy con contraseña y HTTPS. **Nunca la publiques en internet sin protección.**

## Desarrollo

Requisitos: Node.js 22 o superior, pnpm (`corepack enable`) y Docker.

```bash
pnpm install
cp .env.example .env
pnpm db:up        # PostgreSQL en 127.0.0.1:5492 (con Docker en WSL: docker compose up -d --wait db)
pnpm db:migrate
pnpm dev          # http://127.0.0.1:3400
```

## Servidor con Docker

```bash
# .env en la carpeta del proyecto
POSTGRES_PASSWORD=<contraseña larga>        # antes del primer arranque
APP_TIMEZONE=America/Lima
APP_BIND=<IP de Tailscale del servidor>     # por defecto 127.0.0.1
APP_PORT=3400

docker compose up -d --build
```

Levanta PostgreSQL y la aplicación; al arrancar se aplican las migraciones pendientes. Para actualizar: `git pull && docker compose up -d --build`.

### Sincronizar con Mis Tareas

Cada tarea se copia en Mis Tareas con el nombre del proyecto en su etiqueta, y los cambios de estado hechos allí vuelven aquí. Detalles en [`docs/decisiones.md`](docs/decisiones.md#sincronización-con-mis-tareas-14).

1. Genera una clave: `openssl rand -hex 32`.
2. En el `.env` de **Mis Tareas**, añade `API_KEYS=proyectos:<clave>` y levántalo con `docker compose up -d --build`. Esto crea la red `mis-tareas-api`.
3. En el `.env` de **Proyectos**:

   ```bash
   COMPOSE_FILE=docker-compose.yml:docker-compose.mis-tareas.yml
   MIS_TAREAS_URL=http://mis-tareas:3000
   MIS_TAREAS_CLAVE=<clave>
   PROYECTOS_URL_PUBLICA=http://<IP de Tailscale>:3400   # opcional: enlace «Abrir en proyectos»
   ```

4. `docker compose up -d --build`. Los registros dicen `[mis-tareas] …` si no logra conectarse.

Si Mis Tareas está en otro servidor, no hace falta `COMPOSE_FILE`: pon en `MIS_TAREAS_URL` su dirección dentro de la red privada.

### Conectar Calendario

Calendario lee los hitos y las entregas en `GET /api/v1/eventos`, con una clave de solo lectura.

1. Genera una clave (`openssl rand -hex 32`) y ponla en el `.env` de **Calendario** como `PROYECTOS_CLAVE`.
2. Aquí se guarda solo su hash: `CALENDARIO_CLAVE_HASH=<hash>`, que se obtiene con `printf %s '<clave>' | sha256sum`.

## Comandos

| Comando                                                 | Función                                                |
| ------------------------------------------------------- | ------------------------------------------------------ |
| `pnpm dev` / `pnpm dev:lan`                             | Desarrollo local / accesible desde el móvil en la red  |
| `pnpm build` / `pnpm start`                             | Compilar / ejecutar en producción                      |
| `pnpm db:up` / `pnpm db:down`                           | Levantar / detener PostgreSQL                          |
| `pnpm db:generate` / `pnpm db:migrate`                  | Generar una migración / aplicarlas                     |
| `pnpm lint`                                             | ESLint, incluidas las reglas de arquitectura           |
| `pnpm typecheck`                                        | Tipos                                                  |
| `pnpm test` / `pnpm test:integration` / `pnpm test:e2e` | Unitarias / integración / flujos en móvil y escritorio |
| `pnpm check`                                            | Tipos, lint, unitarias y compilación                   |

Las pruebas usan sus propias bases (`proyectos_test` y `proyectos_e2e`), nunca la de desarrollo. La primera vez: `pnpm exec playwright install chromium`.

## Arquitectura

Screaming Architecture con hexágonos por módulo. Las reglas (CLAUDE.md §4) se comprueban con ESLint: `pnpm lint` falla si una dependencia apunta hacia afuera, si el dominio usa una librería o si un módulo importa otro sin pasar por su `index.ts`.

```text
src/
├── app/            # Rutas de Next.js, delgadas
├── modulos/        # Un módulo por concepto: dominio · aplicacion · infraestructura · interfaz · index.ts
├── compartido/     # dominio (Resultado, FechaLocal, Dinero, Reloj) · infraestructura · interfaz
└── composicion/    # Conecta puertos con adaptadores
```
