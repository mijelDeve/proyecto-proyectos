# Decisiones

Registro de las decisiones importantes y su motivo (CLAUDE.md §13.4). La más reciente, arriba.

## 2026-12-22 · Etapa 0

### Acceso privado sin login

La aplicación es para una sola persona y vive en su servidor personal, así que **no tiene login** (decisión del usuario). La privacidad la da la red: la app escucha solo en `127.0.0.1` y, en el servidor, se publica en la IP de la VPN (Tailscale) con `APP_BIND`. Nunca en `0.0.0.0` con IP pública. La API `/api/v1` sí exige un token por sistema (§10), porque la usan otros servicios.

### Publicación en el servidor propio con Docker

`Dockerfile` (servidor autónomo de Next.js) y `docker-compose.yml` con PostgreSQL 17 incluido. Al arrancar, el contenedor aplica las migraciones pendientes. Motivo: decisión del usuario; mismo esquema que sus otros proyectos.

### Nombre del producto: «Proyectos»

Decisión del usuario.

### Puertos 3400 (app) y 5492 (PostgreSQL)

3000, 3100, 3200, 3300 y 5432–5482 ya los usan otros proyectos de este equipo.

### Reglas de arquitectura con `eslint-plugin-boundaries` 7

Cada carpeta de `src/` es un elemento con tipo (`dominio`, `aplicacion`, `infraestructura`, `interfaz`, `modulo` para el `index.ts`, `compartido-*`, `composicion`, `app`) y la regla `boundaries/dependencies` aplica una política por tipo, con `default: 'disallow'`. Las reglas 1 y 3 se comprueban así; la 2 (dominio sin librerías) con `no-restricted-imports`. Detalles:

- De otro módulo solo se importa su `index.ts` (`fileInternalPath: 'index.ts'`), tanto con `@/modulos/x` como con rutas relativas.
- `dominio` y `aplicacion` no importan otros módulos, ni siquiera su `index.ts`: cuando necesiten algo de otro módulo, lo piden por un puerto. Lo permiten `infraestructura` e `interfaz`.
- Las Server Actions viven en `interfaz` (§4) y obtienen los casos de uso de `composicion`. `composicion` es lo único que ve la infraestructura de todos los módulos; `app` solo ve `composicion` y los `index.ts`.
- Se comprobó con archivos de prueba temporales: 10 importaciones prohibidas fallan y las permitidas pasan.

### Fechas sin hora con días julianos

`FechaLocal` es una cadena `YYYY-MM-DD` con marca de tipo. Sumar y restar días se hace con números de día juliano, sin `Date`, para no depender de la zona horaria (§6). «Hoy» se calcula con el puerto `Reloj` en `APP_TIMEZONE`.

### Bases de datos separadas para pruebas

Integración en `proyectos_test` (se recrea su esquema en cada ejecución) y e2e en `proyectos_e2e` (se recrea la base). Ambas las crea el contenedor la primera vez; las pruebas se niegan a correr contra otra base.

### Skills de diseño

`emil-design-eng` y `design-taste-frontend` ya estaban instaladas en el entorno como plugins, así que no se ejecutó `npx skills add`. La versión instalada del paquete de Emil Kowalski no trae `review-animations`; para revisar animaciones se usarán sus skills `improve-animations` e `interrupt-ui`.

### Colores de proyecto validados

Siete tonos de una paleta categórica validada con un comprobador de daltonismo y contraste, sin el azul porque es el acento. Como cuatro tonos no llegan a 3:1 en el tema claro, el nombre del proyecto siempre acompaña a su color. Ver `docs/diseno.md`.

## Pendiente

- Tecnología del sistema de tareas mensuales (§14): no bloquea; se construye solo el contrato HTTP.
