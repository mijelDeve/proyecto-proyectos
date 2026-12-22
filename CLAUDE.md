# Sistema de gestión de proyectos personales y freelance

> Especificación para construir el proyecto con un agente de código (Claude Code, Cursor u otro).
> Lee el documento completo antes de escribir código. Construye **una etapa a la vez** (sección 11) y detente al final de cada una para que la revise.

## 1. Objetivo

Aplicación web para una sola persona que gestiona sus proyectos personales y freelance. Debe responder rápido a tres preguntas:

1. ¿Qué me toca ahora?
2. ¿Qué entrego y cuándo?
3. ¿Este proyecto me está rindiendo?

Interfaz en español. Uso frecuente desde el celular.

## 2. Alcance

### Versión 1
- Clientes y proyectos
- Fases, tareas, hitos y dependencias
- Gantt por proyecto y línea de tiempo general de todos los proyectos
- Reuniones, con agenda, acuerdos y pendientes
- API para el sistema de tareas mensuales
- API de eventos para el futuro sistema de calendario

### Versión 2
- Registro de horas: estimadas vs. reales
- Cobros: monto acordado, adelantos, pagos pendientes y tarifa real por hora
- Capacidad semanal con aviso de sobrecarga
- Plantillas de proyecto
- Control de cambios de alcance

### Fuera de alcance
- **Vista de calendario.** La tendrá otro sistema, que leerá los datos de este por API. No construir vistas mensuales ni semanales tipo agenda.
- Equipos, roles, permisos y chat
- Portal de clientes, facturación electrónica y app nativa

## 3. Stack

| Área | Elección |
|---|---|
| Framework | Next.js, última versión estable con parches de seguridad, App Router |
| Lenguaje | TypeScript en modo `strict` |
| Estilos | Tailwind CSS, con tokens propios en variables CSS |
| Componentes base | shadcn/ui, adaptados al diseño del proyecto y no con su aspecto por defecto |
| Gantt | `@svar-ui/react-gantt`, edición open source (MIT) |
| Base de datos | PostgreSQL |
| ORM | Drizzle |
| Validación | Zod, solo en los bordes del sistema |
| Pruebas | Vitest (dominio y aplicación) y Playwright (flujos, móvil y escritorio) |

Notas:
- Consulta la documentación de la versión instalada de cada librería. No asumas APIs de memoria.
- La reprogramación automática de SVAR pertenece a su edición PRO. **No la uses:** esa lógica vive en nuestro dominio (sección 6).
- SVAR es un detalle de interfaz. Envuélvelo en un componente propio para poder reemplazarlo.

## 4. Arquitectura

Dos ideas combinadas:

- **Screaming Architecture:** las carpetas nombran el negocio (`proyectos`, `reuniones`, `cobros`), no la tecnología.
- **Hexagonal:** dentro de cada módulo, el dominio no conoce Next.js, React, Drizzle ni HTTP. Se comunica mediante puertos, y los adaptadores los implementan.

```text
src/
├── app/                          # Solo rutas de Next.js: delgadas, sin reglas de negocio
│   ├── (panel)/
│   │   ├── page.tsx              # Hoy
│   │   ├── proyectos/
│   │   ├── linea-de-tiempo/
│   │   ├── reuniones/
│   │   └── clientes/
│   └── api/v1/
│       ├── tareas/
│       └── eventos/
│
├── modulos/
│   ├── clientes/
│   ├── proyectos/                # Proyecto, Fase, Tarea, Hito, Dependencia
│   │   ├── dominio/
│   │   │   ├── proyecto.ts
│   │   │   ├── tarea.ts
│   │   │   ├── dependencia.ts
│   │   │   ├── reprogramar-tareas.ts
│   │   │   └── errores.ts
│   │   ├── aplicacion/
│   │   │   ├── puertos/          # Interfaces: RepositorioDeProyectos, etc.
│   │   │   ├── crear-proyecto.ts
│   │   │   ├── mover-tarea.ts
│   │   │   └── conectar-tareas.ts
│   │   ├── infraestructura/      # Repositorios Drizzle, esquemas y mapeadores
│   │   ├── interfaz/             # Componentes, Server Actions y esquemas Zod
│   │   └── index.ts              # Única API pública del módulo
│   ├── reuniones/
│   ├── tareas-mensuales/         # Contrato con el sistema mensual
│   ├── eventos/                  # Contrato con el futuro calendario
│   ├── horas/                    # Versión 2
│   └── cobros/                   # Versión 2
│
├── compartido/
│   ├── dominio/                  # Resultado, Dinero, FechaLocal, Reloj
│   ├── infraestructura/          # Conexión a la base de datos
│   └── interfaz/                 # Sistema de diseño
│
└── composicion/                  # Conecta los puertos con sus adaptadores
```

### Reglas obligatorias

1. Las dependencias apuntan hacia adentro: `infraestructura` e `interfaz` → `aplicacion` → `dominio`.
2. `dominio` es TypeScript puro, sin librerías externas.
3. Un módulo solo importa de otro a través de su `index.ts`.
4. Las páginas, Server Actions y rutas de API validan la entrada, llaman a un caso de uso y traducen el resultado. Nada más.
5. Las filas de la base de datos no salen de `infraestructura`: se convierten a entidades del dominio.
6. La fecha actual llega por un puerto `Reloj`, para poder probarla.
7. Los errores esperados del negocio se devuelven como `Resultado`, no como excepciones.
8. Configura ESLint para que incumplir las reglas 1, 2 y 3 haga fallar la revisión.

**Sin exceso de abstracción:** crea un puerto solo cuando haya una frontera real (base de datos, reloj, otro módulo o un sistema externo). No agregues buses de eventos, contenedores de inyección de dependencias ni CQRS.

Nombres de negocio en español, sin tildes ni `ñ` en el código.

## 5. Modelo de datos

Todas las entidades tienen `id`, `creadoEn`, `actualizadoEn` y `archivadoEn` (opcional).

| Entidad | Campos principales |
|---|---|
| Cliente | nombre, correo, teléfono, notas |
| Proyecto | nombre, tipo (`personal`, `freelance`), clienteId opcional, estado, prioridad, fechaInicio, fechaLimite, color |
| Fase | proyectoId, nombre, orden |
| Tarea | proyectoId, faseId opcional, título, descripción, tipo (`tarea`, `hito`), estado, fechaInicio, fechaFin, avance (0 a 100), minutosEstimados, minutosReales, orden |
| Dependencia | tareaPreviaId, tareaSiguienteId |
| Reunion | proyectoId opcional, clienteId opcional, título, inicio, fin, zonaHoraria, modalidad, enlace o dirección, estado, agenda, notas |
| Participante | reunionId, nombre, correo opcional |
| Acuerdo | reunionId, descripción, fecha |
| Pendiente | reunionId, descripción, tareaId opcional |

Estados:
- **Proyecto:** `propuesta`, `activo`, `en_pausa`, `terminado`, `cancelado`
- **Tarea:** `por_hacer`, `en_curso`, `bloqueada`, `hecha`
- **Reunión:** `programada`, `realizada`, `reprogramada`, `cancelada`

## 6. Reglas de negocio

### Proyectos y tareas
- Un proyecto freelance requiere cliente. En uno personal es opcional.
- `fechaFin` no puede ser anterior a `fechaInicio`. En un hito son iguales.
- Las fechas de una fase se calculan a partir de sus tareas; no se guardan.
- Una tarea `hecha` tiene avance 100. Si se reabre, el usuario indica el nuevo avance.
- El avance del proyecto se pondera por `minutosEstimados`. Si alguna tarea no tiene estimación, todas pesan igual. Los hitos no cuentan.
- Una tarea que supera la fecha límite del proyecto se permite, con una advertencia visible.

### Dependencias
- Solo del tipo fin → inicio: la siguiente empieza, como mínimo, el día posterior al fin de la previa.
- Solo entre tareas del mismo proyecto.
- Se rechazan los ciclos, las duplicadas y las de una tarea consigo misma.
- Si mover una tarea rompe dependencias, las siguientes se desplazan en cascada conservando su duración.
- Adelantar una tarea **no** adelanta las siguientes.
- Las tareas `hecha` nunca se mueven automáticamente. Si una impide la cascada, se rechaza el cambio y se explica por qué.
- Antes de aplicar una cascada, la interfaz indica cuántas tareas cambiarán. Después permite deshacer.
- La duración se cuenta en días corridos en la versión 1.

### Reuniones
- `fin` debe ser posterior a `inicio`.
- Una reunión virtual admite enlace y una presencial, dirección.
- Un pendiente se convierte en tarea con un clic y queda vinculado a ella. No puede convertirse dos veces.
- Para convertirlo, la reunión debe tener proyecto. Si no lo tiene, se pide elegir uno.
- Los acuerdos conservan su fecha y sirven como respaldo ante cambios de alcance.

### Fechas y dinero
- Las fechas de tareas son días sin hora (`YYYY-MM-DD`). No convertirlas a `Date` con zona horaria.
- Las reuniones se guardan en UTC junto con su zona IANA. Por defecto: `America/Lima`.
- El dinero se guarda en enteros, en la unidad mínima, con su moneda (`PEN` o `USD`). No sumar monedas distintas.

## 7. Pantallas

| Pantalla | Contenido |
|---|---|
| **Hoy** (inicio) | Tareas en curso y atrasadas, próximas entregas y próximas reuniones |
| **Proyectos** | Lista con estado, avance, fecha límite y filtros |
| **Detalle del proyecto** | Resumen, tareas, Gantt y reuniones |
| **Línea de tiempo** | Todos los proyectos activos, para detectar cruces de entregas |
| **Reuniones** | Lista de próximas y pasadas, filtrable por proyecto. No es un calendario |
| **Clientes** | Datos y proyectos asociados |

### Gantt
- Escalas de semana y mes, línea de "hoy" y botón para volver a ella
- Tareas agrupadas por fase, con hitos y dependencias visibles
- En escritorio: arrastrar para mover, estirar para cambiar duración y conectar tareas
- Reuniones como marcadores discretos que se pueden ocultar
- Actualización inmediata, con reversión y mensaje claro si falla al guardar

## 8. Móvil: requisito de primer nivel

Diseña y construye **primero para 375 px** y luego amplía. Una pantalla no está terminada si solo funciona bien en escritorio.

- Sin desplazamiento horizontal de la página entre 320 y 1440 px. Solo el Gantt se desplaza dentro de su contenedor.
- Navegación inferior en móvil y lateral en escritorio.
- Áreas táctiles de 44 × 44 px como mínimo.
- Campos con texto de 16 px o más, para evitar el zoom automático en iOS.
- Respetar `safe-area-inset` y usar `dvh` en vez de `vh`.
- Nada debe depender de `hover`.
- Las tablas se convierten en listas, no en tablas comprimidas.
- Formularios en paneles inferiores, con el teclado correcto para cada campo.
- Crear una tarea debe tomar pocos segundos: solo el título es obligatorio y el resto tiene valores por defecto.

**Gantt en móvil:** no reducir el de escritorio.
- Vista inicial: lista cronológica agrupada por semana, con barras de avance.
- Alternativa: Gantt con la columna de tareas compacta y desplazamiento táctil.
- Al tocar una tarea se abre un panel para editar fechas, avance y dependencias. No exigir arrastre.

## 9. Diseño

### Skills

Instálalas antes de crear la interfaz:

```bash
# Emil Kowalski: detalle, componentes y animación
npx skills@latest add emilkowalski/skills

# Taste Skill: dirección visual, sin aspecto genérico
npx skills@latest add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"
```

| Momento | Skill |
|---|---|
| Definir la dirección visual y los tokens | `design-taste-frontend` |
| Construir componentes e interacciones | `emil-design-eng` |
| Revisar las animaciones terminadas | `review-animations` |

**Cómo usarlas aquí:** `design-taste-frontend` está orientada a landing pages, portafolios y rediseños. Esto es una herramienta de uso diario, así que adapta sus controles:
- `VARIANCE`: baja, para que la estructura sea predecible.
- `MOTION`: baja.
- `DENSITY`: media en móvil y media-alta en escritorio.

Si hay conflicto, el orden de prioridad es: este documento → accesibilidad → `emil-design-eng` → `design-taste-frontend`.

Si una skill no se puede instalar, avísame y continúa con los criterios siguientes.

### Criterios
- Aspecto sobrio, preciso y con personalidad. La información es la protagonista.
- Antes de programar pantallas, propón paleta, tipografía, espaciado, radios y sombras en `docs/diseno.md`, y espera mi aprobación.
- Un solo color de acento. Los colores de proyecto se usan solo para identificar proyectos.
- Temas claro y oscuro.
- Cifras tabulares en fechas, horas y montos.
- Evitar: degradados morados, tarjetas dentro de tarjetas, emojis como iconos, sombras excesivas y paneles llenos de métricas decorativas.
- Diseñar todos los estados: cargando, vacío, error, sin resultados y contenido muy largo.

### Movimiento
- Solo si explica un cambio o confirma una acción.
- Duración menor a 300 ms, animando `transform` y `opacity`.
- Sin animaciones en acciones muy frecuentes o hechas con el teclado.
- Respetar `prefers-reduced-motion`.

### Accesibilidad
- WCAG 2.2 nivel AA.
- Uso completo con teclado y foco visible.
- El estado nunca se comunica solo con color.
- Todo lo que se logra arrastrando también se puede hacer con un formulario.

## 10. Integraciones

Ambas usan `/api/v1`, un token por sistema (`Authorization: Bearer`), guardado como hash y con permisos limitados. Las respuestas son JSON, paginadas con cursor.

### 10.1 Sistema de tareas mensuales

Todavía no está definido en qué tecnología existe. Construye solo este contrato HTTP. Si luego requiere un conector específico, será un adaptador nuevo sin cambios en el dominio.

| Este sistema es dueño de | El sistema mensual es dueño de |
|---|---|
| Título, proyecto, fechas y dependencias | Día del mes en que se trabaja |
| | Informa estado, avance y minutos reales |

**Leer las tareas de un mes**

```http
GET /api/v1/tareas?mes=2027-01&modificadoDesde=2027-01-10T15:00:00Z
```

Incluye toda tarea cuyo rango de fechas toque ese mes. Con `modificadoDesde`, incluye además las archivadas y las que dejaron de pertenecer al mes, marcadas con `"vigente": false`, para que el otro sistema pueda retirarlas.

**Informar la ejecución**

```http
PATCH /api/v1/tareas/{id}/ejecucion
```

```json
{
  "estado": "en_curso",
  "avance": 60,
  "minutosReales": 180,
  "informadoEn": "2027-01-12T18:30:00-05:00"
}
```

- `minutosReales` es el **total acumulado**, no un incremento: repetir la petición no duplica horas.
- Se ignora un informe más antiguo que el último recibido.
- Se rechaza cualquier intento de cambiar fechas, título o proyecto.

### 10.2 Futuro sistema de calendario

Solo lectura.

```http
GET /api/v1/eventos?desde=2027-01-01&hasta=2027-01-31&modificadoDesde=...
```

```json
{
  "id": "reunion-024",
  "origen": "proyectos",
  "tipo": "reunion",
  "titulo": "Revisión de diseño",
  "todoElDia": false,
  "inicio": "2027-01-14T15:00:00Z",
  "fin": "2027-01-14T16:00:00Z",
  "zonaHoraria": "America/Lima",
  "estado": "programada",
  "enlace": "https://mi-dominio/reuniones/024",
  "modificadoEn": "2027-01-10T20:12:00Z"
}
```

- Tipos: `reunion`, `hito`, `entrega` (fecha límite del proyecto) y `cobro` (versión 2).
- Los eventos de todo el día usan `YYYY-MM-DD` en `inicio` y `fin`, con `fin` inclusivo.
- Lo cancelado o archivado se devuelve con estado `cancelada` al consultar con `modificadoDesde`.
- El `id` nunca cambia.

## 11. Etapas

Al terminar cada etapa: ejecuta las pruebas, muestra capturas en 375 y 1440 px, resume lo hecho y **espera mi aprobación**.

**Etapa 0. Base**
- [x] Proyecto, estructura de carpetas, reglas de ESLint, base de datos y pruebas
- [x] Skills instaladas y `docs/diseno.md` aprobado
- [x] Acceso privado para un solo usuario

**Etapa 1. Proyectos y tareas**
- [x] Clientes, proyectos, fases, tareas e hitos
- [x] Pantallas Hoy, Proyectos, Detalle y Clientes

**Etapa 2. Gantt**
- [ ] Dependencias, cascada y deshacer
- [ ] Gantt de escritorio, vista móvil y línea de tiempo general
- [ ] *Pausa: usar el sistema con un proyecto real antes de seguir*

**Etapa 3. Reuniones**
- [ ] Reuniones, participantes, agenda, acuerdos y pendientes
- [ ] Pendiente convertido en tarea y marcadores en el Gantt

**Etapa 4. Integraciones**
- [ ] API de tareas mensuales y API de eventos
- [ ] Tokens, pruebas de contrato y documentación con ejemplos

**Etapa 5. Freelance (versión 2)**
- [ ] Horas, cobros, capacidad, plantillas y control de cambios

## 12. Calidad

### Pruebas mínimas
- **Dominio:** cascada, ciclos, tareas hechas que bloquean la cascada, avance ponderado, hitos, cambio de mes y año bisiesto.
- **Integraciones:** informes repetidos, desordenados y con campos prohibidos; tareas que salen del mes; token inválido.
- **Flujos en móvil y escritorio:** crear proyecto y tarea, mover una tarea con dependencias, y convertir un pendiente en tarea.

### Una etapa está terminada cuando
- [ ] Pasan tipos, lint, pruebas y compilación
- [ ] Se respetan las fronteras de arquitectura
- [ ] Funciona en 320, 375, 768 y 1440 px, en ambos temas
- [ ] Están resueltos los estados de carga, vacío y error
- [ ] Se puede usar solo con teclado
- [ ] No hay secretos en el repositorio y existe `.env.example`

## 13. Instrucciones para el agente

1. Empieza por la etapa 0. Presenta un plan breve antes de escribir código.
2. No agregues funciones fuera del alcance. Si crees que falta algo, proponlo.
3. Pregunta cuando una duda afecte el modelo de datos o los contratos de API. En lo demás, elige lo más simple y anótalo.
4. Registra las decisiones importantes en `docs/decisiones.md`, con su motivo.
5. No debilites una prueba ni una regla de ESLint para que algo pase.

## 14. Decisiones pendientes

- [ ] Tecnología del sistema de tareas mensuales
- [x] Dónde se publicará la aplicación y su base de datos
- [x] Método de acceso: enlace por correo, passkey o proveedor externo
- [x] Nombre del producto
