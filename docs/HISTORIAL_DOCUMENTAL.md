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

### 2026-12-05 — Ficha Inicial alineada con el frontend y la base normalizada

- Alcance: se unificó `paisEmisorId`; las ocho páginas de admisión trasladan campos relacionales fuera de JSONB, reconstruyen su contenido al recargar y conservan sólo las narrativas aprobadas. El frontend reconoce secciones estructuradas guardadas, usa las categorías vigentes, captura el intervalo del apoyo previo y retiró campos descartados por el contrato institucional.
- Decisiones: D-04, D-19, D-50, D-54, D-60, D-62, D-63, D-65, D-67, D-68, D-69, D-70 y D-71; petición explícita de completar lo necesario para que frontend funcione con la nueva base.
- Verificación: TypeScript de backend y frontend aprobado; 87 pruebas Jest y 14 pruebas focalizadas de admisión aprobadas. Una prueba PostgreSQL transaccional recorrió escritura, lectura y confirmación de las ocho páginas y finalizó con `ROLLBACK` sin conservar datos.
- Rama: rama de trabajo actual.
- Push: pendiente de confirmación y publicación por el equipo.
- Pendientes: seguridad productiva bajo D-02; no forma parte de esta entrega.

### 2026-12-04 — Consolidado administrativo disponible en backend

- Alcance: se añadió `GET /api/v1/reportes/administracion` con año obligatorio y mes opcional. La respuesta consulta las fuentes PostgreSQL aprobadas y entrega los 17 bloques de mujeres, demografía, hijas/hijos, gestación, residencia, referencias, agresores, violencias, motivos y acciones. La ruta previa de valores “Otro” se conserva.
- Decisiones: Administración General es el único actor autorizado; los rangos de edad no se superponen; la migración 119 agrega `MUNICIPIO`, `MUJER` y `DESCONOCIDO`. La adaptación de Ficha Inicial queda para una entrega posterior.
- Verificación: `pnpm run check` aprobado con 87 pruebas backend, 273 frontend, inventario de 117 migraciones, tipos y compilaciones API/web. Un ensayo PostgreSQL temporal aplicó 119 y ejecutó los 17 bloques; OpenAPI y `git diff --check` fueron válidos.
- Rama: `feat/ficha-inicial-catalogos-normalizacion`.
- Push: pendiente de confirmación y publicación por el equipo en `origin/feat/ficha-inicial-catalogos-normalizacion`.
- Pendientes: adaptar la captura de Ficha Inicial a las tres categorías nuevas; definir exportación, impresión y firmas. La migración no se aplicó a Neon ni a otro ambiente compartido.

### 2026-12-04 — Backend de Reportes acotado y sectorizado

- Alcance: se refactorizó la administración existente de valores “Otro” de Ficha Inicial. La agregación de JSONB se trasladó a una consulta parametrizada en repositorio para no cargar todas las fichas en memoria; la actualización conserva auditoría transaccional y la política administrativa heredada salió del controlador hacia un guard local.
- Decisiones: petición explícita de trabajar únicamente el backend de Reportes. No se agregaron informes, indicadores, períodos, exportaciones, formatos ni permisos; D-06 y la capacidad definitiva de D-02 permanecen pendientes.
- Verificación: `pnpm run check` aprobado con 83 pruebas backend, 273 frontend, inventario de 116 migraciones, tipos y compilaciones API/web; ocho pruebas unitarias corresponden a Reportes. La consulta de agregación se ejecutó en PostgreSQL local en modo de sólo lectura y `git diff --check` no reportó errores.
- Rama: `feat/ficha-inicial-catalogos-normalizacion`.
- Push: pendiente de confirmación y publicación por el equipo en `origin/feat/ficha-inicial-catalogos-normalizacion`.
- Pendientes: resolver D-06 y la capacidad de acceso de D-02 antes de construir el informe consolidado o sustituir la restricción administrativa heredada.

### 2026-12-04 — Documentación técnica centralizada

- Alcance: se retiraron los README distribuidos de frontend, base de datos, Postman y módulos; su contenido técnico vigente quedó consolidado en `docs/GUIA_TECNICA.md`. El README raíz permanece como entrada del repositorio y `docs/README.md` como índice documental.
- Decisiones: petición explícita del equipo de no mantener README individuales ni crear más Markdown; las futuras actualizaciones usan exclusivamente los documentos canónicos de `docs/`.
- Verificación: el inventario contiene únicamente `README.md` y `docs/README.md`; no quedan referencias a los archivos retirados. `pnpm run check` aprobó inventario de 116 migraciones, 77 pruebas backend, 273 frontend, tipos y compilaciones API/web; `git diff --check` no reportó errores.
- Rama: `feat/ficha-inicial-catalogos-normalizacion`.
- Push: pendiente de confirmación y publicación por el equipo en `origin/feat/ficha-inicial-catalogos-normalizacion`.
- Pendientes: ninguno para la centralización documental; el contenido funcional pendiente conserva su documento canónico correspondiente.

### 2026-12-04 — Seguridad existente sectorizada y traspaso productivo

- Alcance: `SeguridadService` conserva login Bearer/JWT, sesiones revocables, Argon2id, cambio obligatorio y administración de cuentas, pero delega persistencia a repositorios de usuarios, sesiones y autorización. Los guards dejan de ejecutar SQL y los IDs administrativos se validan como `bigint` textual. No cambia el esquema ni el contrato HTTP.
- Decisiones: petición explícita del equipo de refactorizar sólo lo existente y dejar el trabajo faltante para un compañero. D-02 permanece pendiente; no se decidió cookie `HttpOnly`, CSRF, renovación, MFA, recuperación, intentos, dispositivos ni matriz final.
- Verificación: `pnpm run check` aprobado con 77 pruebas backend, 273 frontend, inventario de 116 migraciones, tipos y compilaciones API/web; cinco pruebas unitarias nuevas de Seguridad y prueba arquitectónica sin acceso a persistencia en servicios, controladores o guards; `git diff --check` sin errores.
- Rama: `feat/ficha-inicial-catalogos-normalizacion`.
- Push: pendiente de confirmación y publicación por el equipo en `origin/feat/ficha-inicial-catalogos-normalizacion`.
- Pendientes: ejecutar el traspaso centralizado en `docs/PLANES_TECNICOS.md`, resolver D-02 y correr la suite HTTP/PostgreSQL de usuarios cuyo ejecutor canónico actual depende de PowerShell/Windows.

### 2026-12-04 — Servicios sin SQL y vistas con consumidores reales

- Alcance: Reportes y los descartes automáticos de formularios y Ficha Inicial delegan persistencia a repositorios; las actualizaciones simples usan TypeORM y el SQL restante queda limitado a JSONB, auditoría y reloj autoritativo dentro de repositorios. Albergue consume la vista existente `v_estado_estancia_albergue` en listado, resumen y salidas pendientes. Se añadió una prueba arquitectónica que impide SQL en servicios y controladores fuera de Seguridad.
- Decisiones: petición explícita del equipo de trabajar el punto 8; una vista sólo se admite con consumidores identificados, uso en la misma entrega y prueba PostgreSQL. No se crean vistas preventivas ni materializadas sin política aprobada de refresco y tolerancia a desfase.
- Verificación: `pnpm run check` aprobado con 72 pruebas backend, 273 frontend, inventario de 116 migraciones, tipos y compilaciones API/web; `scripts/test-estado-albergue-derivado.cjs` aprobó la vista y la protección de históricos en PostgreSQL local desechable; `git diff --check` sin errores.
- Rama: `feat/ficha-inicial-catalogos-normalizacion`.
- Push: pendiente de confirmación y publicación por el equipo en `origin/feat/ficha-inicial-catalogos-normalizacion`.
- Pendientes: `SeguridadService` conserva SQL directo porque Seguridad se trabajará al final, según la instrucción vigente del equipo.

### 2026-12-04 — Backend alineado con el esquema consolidado en áreas de atención

- Alcance: Formularios deja de duplicar el tipo en tablas de detalle; Documentos adopta el vínculo directo `expediente_id` + `area_id`; Beneficiarias y Ficha Inicial usan documentos de identificación, estudio booleano, acompañante y residencia normalizados; Albergue deriva el estado y registra asignación interna o externa. Se actualizaron contratos web, OpenAPI, Postman, fixtures y pruebas consumidoras.
- Decisiones: petición explícita del equipo de completar los puntos 2 al 5 y aplicar el contrato nuevo; Seguridad se conserva fuera del alcance para una etapa posterior.
- Verificación: `pnpm run check` aprobado (inventario de 116 migraciones, 70 pruebas backend, 273 frontend, tipos y compilaciones API/web); `test/documentos-arquitectura.unit.cjs` aprobado; `scripts/test-esquema-base.cjs` restauró una base local desechable y confirmó equivalencia con el esquema local.
- Rama: `feat/ficha-inicial-catalogos-normalizacion`.
- Push: pendiente de confirmación y publicación por el equipo en `origin/feat/ficha-inicial-catalogos-normalizacion`.
- Pendientes: refactorización de Seguridad; las suites HTTP que requieren los ejecutores PostgreSQL desechables de Windows no se ejecutaron en este entorno Linux.

### 2026-12-04 — Evolución directa por expediente y área

- Alcance: `EvolucionService` queda como orquestador sin SQL; la persistencia TypeORM se concentra en un repositorio y sólo la proyección de auditoría JSONB conserva SQL parametrizado. La API, OpenAPI, Postman y el frontend eliminan `formularioId` de la hoja evolutiva, reciben `tipoAccionCodigo`, admiten `hijoId` opcional y exponen el catálogo activo de acciones.
- Decisiones: se aplica la resolución final de D-04 confirmada por el usuario del proyecto el 2026-12-03. No se modifican migraciones aplicadas ni el contrato documental que aún usa `formularioId`.
- Verificación: compilaciones API/web y tipos web aprobados; 3 pruebas unitarias de Evolución y 23 pruebas frontend aprobadas; 15 rutas del contrato comprobadas; integración PostgreSQL desechable aprobada para expediente, área, niñez, tipo de acción, corrección y auditoría.
- Rama: `feat/ficha-inicial-catalogos-normalizacion`.
- Push: pendiente de confirmación y publicación por el equipo.
- Pendientes: autenticación y autorización productivas continúan sujetas a D-02; no se ejecutaron escrituras en una base compartida.

### 2026-11-26 — Ficha inicial: catálogos y confirmación de reportería

- Alcance: se conserva 025. La estructura local no publicada se reorganizó en 026 (catálogos explícitos), 027 (tablas y relaciones) y 028 (columnas atómicas), sin catálogo genérico. Los borradores permiten datos parciales y la validación de reportería ocurre al confirmar. Se retiraron las semanas de gestación.
- Rama: `feat/ficha-inicial-catalogos-normalizacion`. Destino de publicación: pendiente de verificación y push del equipo.
- Pruebas: inventario de migraciones, prueba unitaria de inventario, 13 pruebas de servicio de ficha inicial, 12 pruebas de admisión, TypeScript backend/frontend y compilación Vite aprobados. No se aplicó ninguna migración a Neon.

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

## 2026-12-04 — Inventario auditable de reconstrucción de base de datos

- Alcance: organización de las migraciones 028–119 por fase, tipo de operación,
  objeto y ciclo de vida, incluyendo SQL dinámico de renombre, creación y retiro.
- Entregables: `scripts/auditar-migraciones.cjs`,
  `database/migrations/auditoria.json`, prueba unitaria y actualización de los
  documentos canónicos de estado y QA.
- Restricción conservada: no se reescribió, compactó ni ejecutó ninguna migración.
- Rama y push: trabajo local; sin publicación solicitada.

## 2026-12-05 — Compactación autorizada de migraciones 028–119

- Alcance: reemplazo definitivo de 92 archivos por siete migraciones 028–034,
  agrupadas por responsabilidad y conservando el orden SQL interno.
- Trazabilidad: manifiesto versión 2 con los 92 nombres y hashes de origen;
  auditoría JSON regenerada para la serie consolidada.
- Verificación: aplicación completa en PostgreSQL local desechable desde 003,
  consolidado administrativo, pruebas de inventario, control de equivalencias
  históricas y `pnpm run check` completo.
- Publicación: trabajo local; sin push solicitado.

## 2026-12-05 — Depuración de pruebas y fixtures

- Alcance: retiro de 26 archivos huérfanos, renombre de la semilla de
  identificación para demostración y conexión de seis pruebas vigentes al
  control integrado.
- Resultado: `test/` y `test/fixtures/` quedan sin archivos sin consumidor
  activo; 7 controles CJS se ejecutan directamente en `pnpm check`, 14 mediante
  runners PowerShell y 53 pruebas SQL/integración mediante runners Node.
- Verificación: `pnpm run check` completo y `git diff --check` aprobados.
- Publicación: trabajo local; sin push solicitado.

## 2026-12-05 — Normalización del contrato de padres de Guardería

- Alcance: adaptación de entidad, DTO y repositorio a la identidad compartida
  `persona_relacionada` y al vínculo `padre_nino.persona_id`, sin cambiar la forma
  de la respuesta HTTP existente.
- Integridad: nombre obligatorio, reutilización serializada por DPI/CUI,
  discrepancias y vínculos duplicados rechazados, edición y auditoría atómicas.
- Pruebas: contrato Postman/ORM, suite PostgreSQL de paternidad actualizada,
  comparación de metadatos con la base local, pruebas backend y compilación API.
- Rama y publicación: trabajo local; sin push solicitado.

## 2026-12-05 — Adaptación de Ficha Inicial a catálogos normalizados

- Alcance: los campos de detalle «Otro/a» de etnia, ocupación y escolaridad
  quedan condicionados por la opción seleccionada del catálogo, sin depender
  del valor provisional `OTRO_CATALOGO`.
- Compatibilidad: el cliente reconoce el indicador `esOtro` cuando el contrato
  lo exponga y mantiene la detección por etiqueta para el catálogo vigente.
- Verificación: `pnpm typecheck:web` y las pruebas de configuración y asistente
  de Admisión (15 pruebas) aprobadas; `git diff --check` sin hallazgos.
- Rama y publicación: `feat/ficha-inicial-catalogos-normalizacion`; trabajo
  local, sin commit ni push solicitado.

## 2026-12-05 — Responsable de salida temporal de Albergue

- Alcance: la captura de salida temporal permite elegir una persona externa o
  un usuario interno, enviando exclusivamente `personaExternaNombre` o
  `usuarioAsignadoId` conforme al contrato vigente.
- Límite: no se añadió consulta de usuarios ni se infieren permisos; el
  identificador interno se valida en el servidor contra usuarios activos.
- Verificación: `pnpm typecheck:web`, pruebas de API y de movimientos de
  Albergue (6 pruebas) y `git diff --check` aprobados.
- Rama y publicación: `feat/ficha-inicial-catalogos-normalizacion`; trabajo
  local, sin commit ni push solicitado.

## 2026-12-06 — Reportes institucionales de Administración General

- Alcance: nueva ruta `/reportes` con pestaña de tablero anual y pestaña de
  consolidado de los 17 bloques aprobados; filtro de año obligatorio y mes
  opcional sobre `GET /api/v1/reportes/administracion`.
- Datos: el tablero muestra únicamente indicadores que el contrato expone. El
  conteo independiente de fichas iniciales del año requiere ampliar la API y no
  se infiere desde totales de atención.
- Verificación: `pnpm typecheck:web`, 27 pruebas de reportes y rutas, compilación
  de producción y `git diff --check` aprobados.
- Rama y publicación: `feat/ficha-inicial-catalogos-normalizacion`; trabajo
  local, sin commit ni push solicitado.
