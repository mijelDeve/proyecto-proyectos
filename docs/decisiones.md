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

## 2026-12-22 · Etapa 1

### Prioridad: baja, media y alta

Tres valores, con «media» por defecto. Lo eligió el usuario.

### Una tarea creada solo con el título va de hoy a hoy

Si se da solo el inicio, el fin es el mismo día. Lo eligió el usuario.

### Quitar es archivar

Clientes, proyectos, fases y tareas no se borran: se archivan y se pueden restaurar. Lo eligió el usuario. Archivar una fase deja sus tareas sin fase. Un proyecto archivado no admite cambios hasta restaurarlo.

### Reglas del panel «Hoy»

- **En curso y atrasadas:** tareas no hechas de proyectos en marcha que están en curso o cuyo inicio ya llegó. Las atrasadas (fin antes de hoy) van primero.
- **Próximas entregas:** hitos pendientes y fechas límite de proyectos en marcha de los próximos 14 días, más las ya vencidas.
- «En marcha» significa propuesta, activo o en pausa, sin archivar.
- Las reuniones se añaden en la etapa 3.

### Navegación solo con lo que existe

La navegación muestra Hoy, Proyectos y Clientes. Línea de tiempo y Reuniones aparecen cuando se construyan (etapas 2 y 3), para no tener enlaces a pantallas vacías. Lo mismo con las vistas Gantt y Reuniones del detalle del proyecto.

### Formularios en una hoja

Panel inferior en el móvil (se cierra deslizando hacia abajo y queda sobre el teclado) y panel lateral desde 1024 px. Un formulario nuevo pone el foco en su primer campo. Al cerrar, el foco vuelve al elemento que lo abrió.

### Mover sin arrastrar

Las tareas y fases se reordenan con «Subir» y «Bajar» en su menú de acciones. Funciona con teclado y en el móvil. Arrastrar llega con el Gantt (etapa 2), siempre con esta alternativa.

### Cambio de estado sin animación

El cambio de estado se hace desde la fila, con un menú, y se ve al instante. No se anima porque es la acción más frecuente. Reabrir una tarea hecha pide su nuevo avance (0 a 99); en un hito no, porque no tiene avance parcial.

### Estimación en horas

El formulario pide horas (admite decimales con coma o punto) y guarda minutos enteros.

### Filtros en la URL

Los filtros de Proyectos van en la URL (`estado`, `tipo`, `cliente`, `archivados`), así se pueden guardar o compartir. Sin filtros se ven los proyectos en marcha.

### Fronteras entre módulos en la interfaz

La ficha del cliente no importa componentes de proyectos: la página le pasa la lista de proyectos ya renderizada.

## Etapa 2

### Mover una tarea antes de que termine su previa

Se rechaza con un mensaje que dice desde qué día puede empezar. La cascada solo empuja hacia adelante a las siguientes; nunca adelanta ni mueve a la previa.

### Dependencias archivadas

Quitar una dependencia la archiva. Archivar una tarea archiva sus dependencias en ambos sentidos; restaurarla no las restaura (habría que comprobar de nuevo ciclos y fechas).

### Deshacer

«Deshacer» devuelve las fechas solo si no cambiaron desde entonces y el resultado cumple todas las dependencias vigentes. Si el cambio vino de crear una dependencia, deshacerlo también la quita, en la misma transacción. Dentro del panel de la tarea, «Deshacer» aparece en el propio panel: un aviso flotante no se puede pulsar ni alcanzar con el teclado mientras hay un panel modal abierto.

### Gantt

- SVAR React Gantt 2.8.5 (MIT), usado solo en `interfaz/cronograma/gantt-svar.tsx`. Recibe un modelo propio (`modelo.ts`): cambiar de librería no toca nada más.
- Los marcadores de SVAR son de la edición PRO: la línea de «hoy» se dibuja resaltando la columna del día (`highlightTime`).
- La semana empieza el lunes: se usa `Locale` con el calendario en español de `@svar-ui/core-locales` (por eso `@svar-ui/react-core` y `@svar-ui/core-locales` son dependencias directas).
- Barras con el estilo aprobado: color del proyecto al 22 %, borde del color, avance al 55 %. Los nombres van en la columna de la izquierda, no dentro de las barras.
- El avance no se arrastra en el Gantt: se cambia en el panel.
- En pantallas táctiles el Gantt es de solo lectura: tocar una tarea abre el panel.
- Por debajo de 720 px el Gantt compacto muestra solo el diagrama, con el nombre sobre cada barra (SVAR no muestra dos paneles a la vez por debajo de 650 px).

### Vista por defecto en el móvil

La pestaña «Gantt» abre en el móvil la lista por semanas; el Gantt compacto queda como alternativa.

### Reuniones

El destino «Reuniones» sigue oculto en la navegación hasta la etapa 3.

### drizzle-kit y `server-only`

`drizzle.config.ts` resuelve `server-only` a un módulo vacío, como ya hacían las pruebas de integración: el esquema de proyectos importa el índice de clientes, que exporta interfaz.

## Backlog

### Tareas sin fecha

El backlog son las tareas del proyecto sin fechas: `fecha_inicio` y `fecha_fin` admiten nulo, pero la base exige las dos o ninguna (`tareas_backlog_check`). No hay una tabla ni un estado aparte; «Planificar» es ponerle fechas.

- Un hito siempre tiene fecha (`hito_sin_fecha` en el dominio y `tareas_hito_con_fecha_check` en la base).
- Las tareas del backlog no salen en el Gantt, en la lista por semanas, en la línea de tiempo ni en el rango de su fase. En «Hoy» solo salen si están en curso.
- No se atrasan ni pasan la fecha límite.
- No se enlazan: crear una dependencia con una tarea del backlog falla con `dependencia_en_backlog`. Una tarea con dependencias no puede volver al backlog; antes hay que quitarlas.
- Entrar o salir del backlog no mueve otras tareas.

### Dónde se ve

En la vista «Tareas», la sección «Backlog» va debajo de las fases. Tiene su propia creación rápida; las del backlog salen solo ahí, no en su fase. En el formulario, «Fechas: Con fechas / Backlog (sin fechas)» las pone o las quita. Se ofrece solo en tareas, porque un hito siempre tiene fecha. El menú de cada tarea del backlog tiene «Planificar», que abre el formulario con las fechas a la vista.

## Sincronización con Mis Tareas (§14)

El sistema de tareas mensuales es **Mis Tareas** (`proyecto-organizacion-diaria`), por su API v1. Puerto `SistemaDeTareas` en `aplicacion/puertos`, adaptador `SistemaDeTareasHttp`; el dominio no cambia.

### Qué se envía

Cada tarea del proyecto, hitos y backlog incluidos, tiene una copia en Mis Tareas:

| Mis Tareas                          | Proyectos                                                                                 |
| ----------------------------------- | ----------------------------------------------------------------------------------------- |
| `externalId`                        | `tarea-<id>`                                                                              |
| `title`                             | título                                                                                    |
| `description`                       | descripción, recortada a 2000 caracteres                                                  |
| `dueDate`                           | fecha de fin; `null` en el backlog                                                        |
| `priority`                          | prioridad del proyecto (`baja/media/alta` → `low/medium/high`)                            |
| `status`                            | `por_hacer` y `bloqueada` → `todo`, `en_curso` → `in_progress`, `hecha` → `done`          |
| `sourceGroup`                       | nombre del proyecto: Mis Tareas lo muestra en la etiqueta y permite filtrar por él        |
| `externalUrl`                       | enlace a la tarea si se define `PROYECTOS_URL_PUBLICA`                                    |
| `sourceGroupId`, `sourceGroupColor` | id del proyecto y su color en hexadecimal, para el calendario                             |
| `kind`                              | `milestone` en los hitos; `task` en lo demás. Mis Tareas no envía los hitos al calendario |

- Archivar una tarea, o su proyecto, la **elimina** en Mis Tareas. Si se desarchiva, se vuelve a crear.
- Renombrar el proyecto actualiza el `sourceGroup` de todas sus tareas.

### Cuándo

- Después de cada Server Action que guarda (`after()`), sin hacer esperar la respuesta.
- Cada `MIS_TAREAS_INTERVALO_SEGUNDOS` (60 por defecto), desde `src/instrumentation.ts`.
- Si faltan `MIS_TAREAS_URL` o `MIS_TAREAS_CLAVE`, no se sincroniza. Así pasa en desarrollo, en las pruebas y en los e2e.
- Solo corre una sincronización a la vez. Si se pide otra mientras corre, se repite al terminar.

### Cómo sabe qué enviar

La tabla `copias_en_mis_tareas` guarda, por tarea, el id remoto y la última carga enviada (JSON). Se envía solo si la carga actual es distinta. No depende de marcas de tiempo, así que también detecta cambios del proyecto, como el nombre o la prioridad.

### Lo que vuelve

Solo vuelve el **estado**. Se consulta `GET /tasks?updatedSince=<cursor>`, y el cursor (el `updatedAt` más reciente visto) se guarda en `estado_de_sincronizacion`.

- Reabrir en Mis Tareas una tarea hecha la deja `por_hacer` con **avance 0**.
- `todo` en Mis Tareas no saca a una tarea de `bloqueada`.
- **Conflictos:** si el estado cambió en los dos lados desde el último envío, gana el de Proyectos, que se envía después.

### Errores

- **Sin conexión**, clave inválida, 409, 429 o 5xx: se corta la vuelta sin registrar nada y se reintenta en la siguiente. El aviso en el log sale al perder la conexión y al recuperarla, no en cada vuelta.
- **400 (datos rechazados):** se guarda el mensaje en la copia y no se reintenta hasta que la tarea cambie.
- **404 al actualizar** (la eliminaron en Mis Tareas): no se recrea de inmediato. Se vuelve a crear cuando la tarea cambie aquí.
- `POST` es idempotente por `externalId`. Si la tarea ya existía, por un envío anterior que no llegó a registrarse, se actualiza a continuación.

### Docker

Cada aplicación tiene su propio compose. Mis Tareas crea la red `mis-tareas-api` con el alias `mis-tareas`. Proyectos se une a ella solo con `docker-compose.mis-tareas.yml`, que se activa con `COMPOSE_FILE` en el `.env`. Así, Proyectos arranca igual aunque Mis Tareas no exista.

### Arquitectura

`src/instrumentation.ts` es un elemento nuevo de ESLint (`arranque`) que solo puede importar la composición. Se declara con `mode: 'file'`, la única forma que este plugin admite para un elemento de un solo archivo; el plugin avisa de que está obsoleto. Esto no relaja ninguna regla existente.

## API de eventos para el calendario

`GET /api/v1/eventos?desde&hasta&cursor` (§10.2), solo lectura. Contrato en `CALENDARIO.md` §6 de `sistema-calendario`.

- **Qué entrega:** los hitos y la fecha límite de los proyectos (`entrega`). Las reuniones y los cobros se suman cuando existan. Las tareas comunes no: el calendario las recibe de Mis Tareas, que sabe en qué día se planean.
- **`proyecto: { id, nombre, color }`** en cada evento. Es un campo más que los de §10.2. El `id` es el mismo que se envía a Mis Tareas.
- **Estado:** un hito `hecha` o la entrega de un proyecto `terminado` llega como `realizada`; lo de un proyecto `cancelado`, como `cancelada`; lo demás, como `programada`. Lo archivado no se envía.
- **`modificadoDesde`** de §10.2 no se implementó: el calendario pide siempre el rango completo.
- **`enlace`** es relativo a la dirección de Proyectos. El calendario ya la conoce y solo acepta enlaces hacia ella.
- **Clave:** una sola, para el calendario, guardada como SHA-256 en `CALENDARIO_CLAVE_HASH`. Una clave aleatoria de 256 bits no necesita un hash lento. Sin la variable, la API responde `401`.
- **Orden al desplegar:** primero Mis Tareas y después Proyectos. Una versión anterior de Mis Tareas ignora `kind`, `sourceGroupId` y `sourceGroupColor`, y Proyectos no los reenvía hasta que la tarea cambie.
