# Historial de cambios y publicaciones

Este es el único Markdown para registrar entregas, cambios y publicaciones.
No crear documentos de contexto, avance, QA, integración, reconstrucción,
entrega o cierre. Las decisiones se registran exclusivamente en
`DECISIONES_Y_DUDAS.md`; las reglas técnicas se actualizan en su documento
canónico existente.

## Cómo registrar una entrega

Antes de confirmar un cambio que se publicará, agregar una entrada al inicio de
`## Entregas`. No registrar un archivo por cada cambio.

```md
### AAAA-MM-DD — Título breve de la entrega

- Alcance: módulos o documentos modificados y resultado observable.
- Decisiones: identificadores `D-XX` aplicados, o `ninguna`.
- Verificación: comandos, pruebas o revisión ejecutados y su resultado.
- Rama: nombre de la rama de publicación.
- Push: destino previsto `origin/<rama>`; después de publicarlo, anotar el hash o enlace del commit/PR publicado.
- Pendientes: límites conocidos o `ninguno`.
```

Si el push falla, registrar el estado como pendiente; no declarar una entrega
publicada hasta que Git confirme el push. No duplicar aquí decisiones ni listas
de archivos: usar los enlaces de Git, el commit o el pull request.

## Entregas

### 2026-11-25 — Inicializador manual de usuarios de demostración

- Alcance: once cuentas ficticias con empleados propios, roles existentes asignados explícitamente, Argon2id, alta transaccional auditada y protección contra repetición. Por corrección de Eduardo, se retira el generador PDF del PR; la entrega PDF y las claves preparadas quedan exclusivamente fuera de Git. `--credenciales` permite importar ese lote privado. No cambia módulos, permisos, esquema, migraciones ni arranque.
- Decisión: petición explícita de Eduardo; preparar, simular con todas las migraciones y abrir PR si resulta correcto. Acuerdo documentado en `DECISIONES_Y_DUDAS.md`.
- Verificación: `pnpm check` aprobado en la entrega inicial (50 backend, 265 frontend, 3 omisiones existentes, tipos y compilación); tras esta corrección, nueve escenarios PostgreSQL/HTTP aprobados, once logins con perfil/logout, auditoría, concurrencia, rollback, importación privada y ausencia de generación PDF. Detalle en `VERIFICACION_CALIDAD.md`.
- Rama: `usuarios-demo`, desde `origin/main` 88ce2a4.
- Push verificado: `origin/usuarios-demo`, commit funcional `aa13006`; [PR 39 hacia main](https://github.com/edujrubm/Sistema-Nuevos-Horizontes/pull/39), sin fusión automática.
- Pendiente: encargado revisa roles e historial del ambiente y ejecuta manualmente. No se crearon cuentas en la BD compartida; fusionar el PR no las crea. Las limitaciones actuales de autorización no cambian.

### 2026-11-18 — PDFs disponibles sin aprobación

- Alcance: retiro del flujo de aprobación de PDF en Documentos: vigencia desde la carga, filtros VIGENTE/ANULADO y textos/indicadores acordes. Albergue recibe sólo la actualización documental de la decisión.
- Decisión: D-13 confirmada por Eduardo: «No es necesaria esa aprobación, quita eso». No se modifican fichas, permisos por área ni migraciones históricas.
- Verificación: check completo aprobado (49 backend, 258 frontend y compilación; 3 omisiones explícitas de servidor), 72 pruebas PostgreSQL sin fallos y tres flujos reales React/HTTP/PostgreSQL/PDF sin aprobación. No se alteran fichas ni migraciones.
- Ramas: documentos para aplicación y documentación; albergue sólo para guías canónicas.
- Push verificado: [Documentos 655bccb](https://github.com/edujrubm/Sistema-Nuevos-Horizontes/commit/655bccb29e1ccc8b22a146c6b4fbaa96f0dcaadc) y [guías de Albergue ecf0d3d](https://github.com/edujrubm/Sistema-Nuevos-Horizontes/commit/ecf0d3d85b1d338f17412eda2ba571a6a42f98f3). Sin PR ni fusión a main; sin escrituras sobre BD compartida.


### 2026-11-18 — Albergue y Documentos preparados para revisión

- Alcance: persistencia de Albergue/Documentos en repositorios propios, operaciones simples con TypeORM, auditoría y frontend institucional. Incluye saneamientos mecánicos del lockfile, un import duplicado y pruebas desactualizadas. No modifica tablas, migraciones ni código funcional de compañeros.
- Decisiones: publicación autorizada por Eduardo en las ramas normales de cada módulo. D-02, D-03 y D-13 siguen explícitos; no se inventa sesión ni aprobación documental.
- Verificación: check completo por rama y en combinación (49 backend, 257 frontend, 3 omisiones explícitas de servidor); PostgreSQL 71/71/75 sin fallos. Flujo real React/HTTP/PostgreSQL/PDF aprobado en las tres áreas consumidoras. Ambos órdenes de fusión se verificaron sin conflictos.
- Ramas y destino: albergue → origin/albergue; documentos → origin/documentos. Base main 1bf827f. Los ajustes visuales de Legal/Social/Guardería quedan fuera de esta publicación.
- Push funcional publicado y verificado: [albergue 1fa9873](https://github.com/edujrubm/Sistema-Nuevos-Horizontes/commit/1fa9873dcf8360991858fce87199c2a9ec1036e7); [documentos 348d20b](https://github.com/edujrubm/Sistema-Nuevos-Horizontes/commit/348d20be2df114be4452374166d6e039f786fdef). Actualización atómica, sin force-push. Sin PR, fusión a main u operaciones sobre la BD compartida.



### 2026-11-17 — Consolidación de informes por módulo

- Alcance: los informes puntuales de integración, reconstrucción, QA y cierre de Social, Legal y Guardería se concentran en las guías globales de integración, planificación y verificación; la guía específica de Postman Social se incorpora al README general de Postman.
- Decisiones: ninguna; no se cambian contratos, migraciones ni reglas de negocio.
- Verificación: revisión de referencias y `git diff --check` al preparar la entrega.
- Rama: `main`.
- Push: pendiente de confirmar y publicar en `origin/main`.
- Pendientes: añadir entradas futuras sólo en este historial y actualizar las guías globales existentes.

### 2026-11-17 — Historial único y prohibición de nuevos Markdown

- Alcance: reglas globales, backend y frontend actualizadas para impedir nuevos archivos Markdown de contexto o avance; este historial pasa a concentrar las entregas y publicaciones.
- Decisiones: ninguna; es una convención de documentación solicitada por el equipo.
- Verificación: `git diff --check` sin errores.
- Rama: `main`.
- Push: pendiente de confirmar y publicar en `origin/main`.
- Pendientes: completar el hash o enlace del commit/PR después de que Git confirme la publicación.

### 2026-11-12 — Limpieza y centralización documental

- Alcance: se concentró la documentación vigente, se retiró contexto duplicado y se añadieron reglas globales para agentes de IA.
- Decisiones: D-09 actualizada para la revisión de ORM; demás reglas sin cambio de negocio.
- Verificación: revisión de enlaces Markdown y `git diff --check` sin errores al momento de preparar la entrega.
- Rama: `main`.
- Push: `5e2f629` publicado en `origin/main`.
- Pendientes: aplicar la regla de historial único a futuras entregas; no crear nuevos Markdown de contexto.

## Nota histórica

El 12 de noviembre de 2026 se retiraron documentos de contexto duplicado,
propuestas de esquema no aplicadas e informes puntuales de integración. Su
contenido permanece recuperable desde Git si se necesita rastrear una entrega
anterior.

## Depuración local del legado — 2026-11-24

Petición explícita de Eduardo. Base origin/main 520e1a3, copia local separada del
PR 36. Se elimina la propuesta SQL de laboratorio, dos traducciones de FK que
sólo pertenecían a esa propuesta y variables de activación sin consumidor. Se
retira el mapeo ORM de revisión y se publica una lista expresa de campos del PDF.
La migración nueva 024 archiva revisión antes de retirarla del esquema operativo.
No se editan migraciones históricas ni se aplica nada a un ambiente compartido.
Estado: cambios locales sin commit, push ni PR de esta depuración.

La regresión incorpora el contexto de autenticación actual sólo en nuestras
pruebas: JWT de ensayo en el ejecutor y AuthProvider en tres pruebas de navegación.
No cambia el código de Seguridad, Admisión, Niños ni el layout del equipo.
Resultados detallados en VERIFICACION_CALIDAD.md. 024 sólo se probó localmente;
requiere revisión, respaldo y ejecución única por el encargado antes del despliegue.

## Entrega conjunta de depuración e inventario — 2026-11-24

Petición de Eduardo: revisar, reemplazar el PR 36 y abrir un único PR sin fusionar.
Base final: origin/main f931ee70e13789134b0ecc73ea348747c23c6ad6. Rama de entrega:
depuracion. Destino del push: origin/depuracion; base del PR: main.

Incluye retirada del SQL experimental y referencias de FK sin consumidor,
mapeo de revisión documental retirado, serialización explícita de campos públicos,
imports y variables sin uso, y formato de Legal. No cambia diseño ni reglas de
los módulos. Los únicos cambios en Seguridad son referencias documentales y los
nombres de sus archivos SQL; no se modifican su implementación ni sus sentencias.

El inventario 003–024 conserva orden y contenido SQL histórico, salvo un comentario
de cabecera normalizado. Se agrega manifiesto con hashes/equivalencias y verificador
sin conexión a BD, integrado en pnpm check. La única modificación nueva de esquema
es 024: archiva revisión y catálogo antes de retirarlos de la tabla operativa.

Validación: pnpm check; TypeScript sin imports/parámetros sin uso en API y web;
84 comprobaciones integradas; Legal 31, Social 30, Guardería 31 y Paternidad 9.
Hay 3 pruebas web previamente omitidas. No hay ejecución SQL en el servidor del
equipo, despliegue ni fusión. El encargado conserva revisión del registro real,
respaldo y ejecución única de 024 cuando corresponda. Ver VERIFICACION_CALIDAD.md.

Publicación confirmada: commit 45fe411 en origin/depuracion. PR nuevo:
https://github.com/edujrubm/Sistema-Nuevos-Horizontes/pull/37 (abierto hacia main,
listo para revisión y sin conflictos de Git al consultar). El PR 36 quedó cerrado
sin fusionar. No se ejecutaron migraciones en el servidor del equipo.

## 2026-12-07 — Recuperación y renumeración de reportería

- Alcance: recuperación aislada del cliente y módulo de reportes, sin trasladar
  cambios de Seguridad; las migraciones no aplicadas de reportería se
  renumeraron de `035` a `044`.
- Restricción: no se ejecutó SQL ni se modificó una base compartida.
- Verificación: inventario de 42 migraciones, compilación API, tipos web y 27
  pruebas de rutas y reportes aprobadas.
- Rama y publicación: `feat/reportes-institucionales`; trabajo local, sin
  commit ni push solicitado.
