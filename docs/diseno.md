# Diseño

> **Estado: aprobado el 2026-12-22.**
> Muestra visual: `docs/muestra/index.html` (ábrela en el navegador; respeta el tema del sistema).

## Dirección

Una herramienta de trabajo diario, no un panel de métricas. La pantalla empieza dentro de la tarea: qué toca ahora, qué se entrega y cuándo. Aspecto sobrio y preciso: superficies planas, una línea fina para separar, tipografía con carácter y color solo donde significa algo.

- **El proyecto como alcance fijo.** En el detalle de un proyecto, la cabecera mantiene siempre a la vista el nombre, el cliente, el estado, la fecha límite y el avance. Debajo, las vistas hermanas (Resumen, Tareas, Gantt, Reuniones) cambian justo encima de su contenido, sin perder el alcance. En el móvil, las vistas pasan a una fila desplazable con el nombre de la vista activa.
- **Listas, no tablas.** Cada fila lleva título, proyecto (punto de color y nombre), fechas y estado. En escritorio las columnas se alinean; en el móvil la fila se apila en dos líneas.
- **Nada de métricas decorativas.** Una cifra aparece solo si responde a una de las tres preguntas del producto (qué toca, qué entrego, si rinde).
- **Controles de la skill:** `VARIANCE` baja (estructura predecible), `MOTION` baja, `DENSITY` media en móvil y media-alta en escritorio.

## Color

Un solo color de acento, el **azul cobalto**: acciones principales, selección, foco, enlaces y la línea de «hoy» del Gantt. Los colores de proyecto solo identifican proyectos y nunca se usan para estados.

### Neutros y acento

| Token                  | Claro     | Oscuro    | Uso                                                                          |
| ---------------------- | --------- | --------- | ---------------------------------------------------------------------------- |
| `--lienzo`             | `#F6F6F4` | `#111214` | Fondo de la página                                                           |
| `--superficie`         | `#FFFFFF` | `#18191C` | Listas, paneles y formularios                                                |
| `--superficie-hundida` | `#EFEFEB` | `#202226` | Filas seleccionadas y pistas del Gantt (los campos van sobre `--superficie`) |
| `--borde`              | `#E3E3DD` | `#2C2E33` | Separadores de una línea                                                     |
| `--borde-fuerte`       | `#8A8C86` | `#6B6E75` | Bordes de campos y controles (≥ 3:1)                                         |
| `--texto`              | `#17181A` | `#ECEDEE` | Texto principal                                                              |
| `--texto-secundario`   | `#4A4D52` | `#B4B7BD` | Metadatos                                                                    |
| `--texto-tenue`        | `#686C73` | `#8C9097` | Ayudas y marcas de ejes (≥ 4.5:1 en ambos temas)                             |
| `--acento`             | `#2355D0` | `#7EA2FF` | Botón principal, selección, foco, «hoy»                                      |
| `--acento-texto`       | `#FFFFFF` | `#0B1530` | Texto sobre el acento                                                        |
| `--acento-suave`       | `#E9EFFC` | `#1B2645` | Fondo de la vista o fila activa                                              |

### Estados (siempre con icono y texto, nunca solo color)

| Token           | Claro     | Oscuro    | Uso                                                     |
| --------------- | --------- | --------- | ------------------------------------------------------- |
| `--atrasado`    | `#B42318` | `#F38A80` | Atrasada, fecha límite superada                         |
| `--advertencia` | `#8A5A00` | `#E7B54A` | Tarea más allá de la fecha límite del proyecto, cascada |
| `--bloqueada`   | `#6B4FB8` | `#B3A2F0` | Tarea bloqueada                                         |
| `--hecha`       | `#1F7A45` | `#5CC48A` | Hecha, reunión realizada                                |

Los estados de tarea se muestran con icono + etiqueta: `Por hacer` (círculo vacío), `En curso` (medio círculo), `Bloqueada` (candado), `Hecha` (círculo con check).

### Colores de proyecto

Siete tonos de la paleta categórica validada (`validate_palette.js`): pasan la separación para daltonismo y el mínimo de visión normal en ambos temas. El azul queda fuera porque es el acento. En el tema claro, cuatro tonos están por debajo de 3:1 sobre blanco: por eso **el nombre del proyecto siempre acompaña a su color** (punto + nombre en listas; nombre dentro o junto a la barra en el Gantt).

| Token        | Claro     | Oscuro    |
| ------------ | --------- | --------- |
| `naranja`    | `#F47230` | `#E76624` |
| `aguamarina` | `#00B894` | `#00A888` |
| `amarillo`   | `#F2A600` | `#D28E05` |
| `rosa`       | `#EE7FAC` | `#E24D8B` |
| `verde`      | `#008A17` | `#0AAC23` |
| `violeta`    | `#6A4CE2` | `#9887EF` |
| `rojo`       | `#EC4647` | `#EB6263` |

El color se elige al crear el proyecto; por defecto, el siguiente en este orden. Los textos sobre barras usan siempre los tokens de texto, no el color del proyecto.

## Tipografía

**Instrument Sans** (OFL), servida por la propia aplicación con `next/font`. Es una grotesca con carácter, compacta y muy legible en tamaños pequeños; tiene cifras tabulares.

| Token          | Tamaño / interlineado   | Peso | Uso                                                                  |
| -------------- | ----------------------- | ---- | -------------------------------------------------------------------- |
| `titulo-1`     | 26 / 32 (móvil 22 / 28) | 600  | Título de la pantalla                                                |
| `titulo-2`     | 18 / 24                 | 600  | Nombre de sección, proyecto en el detalle                            |
| `cuerpo`       | 15 / 22                 | 400  | Texto general en escritorio                                          |
| `cuerpo-movil` | 16 / 24                 | 400  | Texto general y **todos los campos** en móvil (evita el zoom de iOS) |
| `meta`         | 13 / 18                 | 450  | Metadatos, ejes del Gantt                                            |
| `etiqueta`     | 13 / 16                 | 550  | Etiquetas de campos, pestañas, estados                               |

- `font-variant-numeric: tabular-nums` en fechas, horas, duraciones, porcentajes y montos.
- Sin mayúsculas sostenidas ni tipografía monoespaciada decorativa. Mayúscula solo inicial.
- Fechas cortas: «lun 21 dic», «21–28 dic». Horas en 24 h: «15:00».

## Espaciado y densidad

Base de 4 px. Escala: `4, 8, 12, 16, 20, 24, 32, 40, 56`.

|                            | Móvil                                   | Escritorio                                     |
| -------------------------- | --------------------------------------- | ---------------------------------------------- |
| Margen de página           | 16 px                                   | 32 px                                          |
| Fila de lista              | 56 px (dos líneas), área táctil ≥ 44 px | 40 px (una línea)                              |
| Controles                  | 44 px de alto                           | 36 px de alto                                  |
| Ancho máximo del contenido | —                                       | 1120 px; el Gantt usa todo el ancho disponible |

## Radios

| Token             | Valor | Uso                                             |
| ----------------- | ----- | ----------------------------------------------- |
| `--radio-control` | 6 px  | Botones, campos, chips de filtro                |
| `--radio-panel`   | 10 px | Paneles y diálogos de escritorio                |
| `--radio-hoja`    | 16 px | Esquinas superiores del panel inferior en móvil |
| `--radio-barra`   | 4 px  | Barras del Gantt y barras de avance             |

Sin tarjetas dentro de tarjetas: una superficie por bloque y separadores de una línea dentro.

## Sombras

Las superficies son planas. Hay sombra solo en lo que flota sobre el contenido:

| Token               | Claro                                                           | Oscuro                                                | Uso                                                   |
| ------------------- | --------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------- |
| `--sombra-flotante` | `0 8px 24px rgb(23 24 26 / .12), 0 1px 2px rgb(23 24 26 / .08)` | `0 8px 24px rgb(0 0 0 / .5)` + borde `--borde-fuerte` | Menús, panel inferior, diálogo, barra que se arrastra |

## Estructura

- **Móvil:** navegación inferior fija con cinco destinos (Hoy, Proyectos, Línea de tiempo, Reuniones, Clientes), con icono y texto, respetando `safe-area-inset-bottom`. El botón «Nueva tarea» vive en la cabecera de cada pantalla, junto al botón de sistemas (salta a las otras apps del homelab). Formularios en panel inferior.
- **Escritorio (≥ 1024 px):** barra lateral de 232 px con los mismos destinos y la lista de proyectos activos (punto + nombre). Junto al título, el botón de sistemas. Formularios en panel lateral o diálogo.
- **Gantt en móvil:** lista cronológica por semanas con barras de avance; el Gantt compacto queda como alternativa con desplazamiento táctil dentro de su contenedor.

## Movimiento

- Solo para explicar un cambio (abrir un panel, mover una barra, aplicar una cascada) o confirmar una acción.
- 150–200 ms, `ease-out`, animando solo `transform` y `opacity`. Panel inferior: 220 ms.
- Sin animación al completar tareas, navegar con teclado ni filtrar.
- Con `prefers-reduced-motion`, el resultado aparece sin transición.

## Estados de cada pantalla

- **Cargando:** esqueleto con la forma real del contenido (filas, cabecera), sin spinners de página completa.
- **Vacío:** una frase que dice qué falta y el botón para crearlo.
- **Sin resultados:** dice qué filtro deja la lista vacía y ofrece quitarlo.
- **Error:** qué falló en palabras simples y «Reintentar». Al fallar un guardado, el cambio se revierte y se avisa con un mensaje que no se cierra solo.
- **Contenido muy largo:** los títulos se cortan con elipsis en filas y barras, y se muestran completos en el panel de detalle.

## Accesibilidad

- Contraste AA: texto ≥ 4.5:1 y controles ≥ 3:1 en ambos temas.
- Foco visible: anillo de 2 px en `--acento` con 2 px de separación.
- Todo lo que se hace arrastrando tiene su formulario: fechas, duración y dependencias se editan en el panel de la tarea.
