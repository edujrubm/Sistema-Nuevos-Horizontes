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

### 2027-01-02 — Migraciones de QA 066 a 070

- Ambiente: nuevos_horizontes_qa.
- Responsable: Codex, con autorización del usuario.
- Registro: 2027-01-02 00:25, America/Guatemala.
- Origen: qa/pruebas-reportes-20261216, base 5d7483c.
- Archivo 066_catalogo_tipos_violencia.sql, SHA-256 f42ad4cd547d57c84130e4ffcebad979bec3370b543417240b56c734a16b2d41.
- Archivo 067_crear_ficha_inicial_trabajador_guarderia.sql, SHA-256 74213ede2be23da5e303a9928d9f3f3ab03859fa392be4814b1cc377a799a52b.
- Archivo 068_documentos_y_vinculos_guarderia.sql, SHA-256 e055432ad879f3b8511bcbdc78de6e099d0ffd0a6bc3e7a7fd7a999c3e3cfbc0.
- Archivo 069_operacion_fichas_guarderia.sql, SHA-256 fb578f4d397c024c01ae4cc00e37abc3895859d20ac616ce6482eb6815850274.
- Archivo 070_guarderia_gestion_por_hijo.sql, SHA-256 8679c16e923ed4185a6429eb1c9324783998a4bf639927c7e78ff840403ce594.
- Previo: inventario válido de 68 archivos y cinco pruebas aprobadas. Los efectos de 064 y 065 estaban presentes. No había tablas de historial visibles. Se cotejaron los objetos y permisos faltantes y se aplicó el tramo en una transacción con verificación previa al commit.
- Resultado: aplicadas las cinco migraciones.
- Verificación posterior: cinco tablas, tres categorías de violencia, seis permisos operativos, CUI opcional, tres índices, dos triggers de auditoría y función de validación de responsable. Se confirmó la disponibilidad de un expediente sintético con Ficha Inicial confirmada y un menor activo.
- Siguiente acción: probar creación, reapertura y confirmación de fichas en QA.


### 2026-12-29 — Aplicación reportada de la migración 060 en QA

El usuario responsable del proyecto reportó que aplicó `database/migrations/060_captura_identificacion_salud.sql` en Neon, base `nuevos_horizontes_qa`, alrededor de las 01:05 de Guatemala. La ejecución terminó sin errores, según su reporte.

Queda pendiente verificar los flujos de Identificación, Salud y Borradores en QA. La aplicación se registra a partir del reporte del usuario.

### 2026-12-28 — Aplicación reportada de la migración 059 en QA

- Ambiente: Neon, base `nuevos_horizontes_qa`.
- Responsable: usuario responsable del proyecto, según su reporte.
- Momento: 2026-12-28 21:30 `America/Guatemala`, según el reporte.
- Origen: no se confirmó la rama ni el commit usados para aplicar. La referencia disponible en el espacio de trabajo es `refactorizacion/modulos-atencion`, commit `6795b9962df0a479212185560cd5dd9590e0f170`.
- Migración: `database/migrations/059_municipio_origen_departamento.sql`, SHA-256 `88ff832429187633d983f4869198efd56eb4cf70d0a92b4fb3f317ab488aedc5`; el manifiesto no registra nombres históricos equivalentes.
- Previo: el último `node scripts/verificar-migraciones.cjs` ejecutado localmente informó inventario válido (57 migraciones) y base `NO_VERIFICADO`. No se aportó referencia de respaldo, ventana ni verificación previa del ambiente destino.
- Resultado: aplicada sin errores, según reporte del usuario; el asistente no ejecutó la operación.
- Verificación posterior: el usuario indica que quedó comprobada y sin errores. No se detallaron objetos ni casos verificados; el asistente no verificó independientemente la base.
- Incidencias y siguiente acción: conservar como pendiente el detalle de la comprobación posterior y el commit aplicado; no reaplicar la migración.

### 2026-12-15 — Cuentas numeradas para el equipo de QA

- Alcance. Se añadieron 66 cuentas sintéticas a `nuevos_horizontes_qa`, con sufijos `.2`, `.3` y `.4` para cada uno de los 22 roles del lote original. Cada cuenta usa el mismo rol que su cuenta base y tiene contraseña propia.
- Verificación. Se comprobaron los 66 eventos de alta auditados, la correspondencia de roles y las contraseñas contra sus hashes. Quedaron 88 accesos de QA y cinco cuentas de autoría. Las cuentas nuevas no recibieron asignaciones personales a expedientes y la matriz conservó 233 asignaciones rol-capacidad.
- Entrega. El PDF actualizado y el lote privado de credenciales se guardaron fuera de Git. La operación se limitó a la base de QA.

### 2026-12-15 — Instalación del esquema de QA en Neon

- Responsable y ventana. Codex por autorización del usuario. Instalación de 12:48:36 a 12:50:53 en `America/Guatemala`.
- Destino y punto de partida. `nuevos_horizontes_qa`, endpoint `ep-curly-cell-b5sfu6wa`. Se verificó por TLS que la base era la solicitada y todavía carecía del esquema `new_horizons`. El punto de partida recuperable es la base vacía creada desde `template0`, sin datos que respaldar antes de esta instalación.
- Origen. `refactorizacion/modulos-atencion` en `6795b99`. SHA-256 de `database/migrations/manifest.json` `126b825a15f553cf224bd2d9024b6262b85e02bea30d3b687fb64d32319323f4`.
- Aplicación. Se ejecutaron `01_new_horizons_postgresql.sql`, `02_ampliacion_formularios.sql` y los 54 scripts del plan limpio de 003 a 058. Se omitieron 025 y 029 conforme al manifiesto, sustituidas por 042 y 038 respectivamente.
- Verificación posterior. Se comprobaron 96 tablas, la tabla de asignaciones de 047, el trigger de firma de 051 y la columna de acciones iniciales de 058. El esquema quedó instalado sin cuentas antes de sembrar. La instalación se limitó a la base QA.
- Semillas. De 12:52:10 a 12:52:35 se cargaron 002, 003 y 004, las cuentas auditadas de QA, los datos y escenarios de 001 y 005 y el historial de 006. Los servicios hicieron las confirmaciones previstas y crearon un PDF sintético. La base quedó con 22 cuentas de acceso, cinco cuentas de autoría, 233 asignaciones rol-capacidad, cinco expedientes, dos fichas iniciales confirmadas y 19 fichas de área confirmadas. Las credenciales y el almacenamiento documental de QA se prepararon en una carpeta privada fuera del repositorio.
- Comprobación desde la aplicación. La API local se conectó sólo a `nuevos_horizontes_qa`. Newman verificó sesiones, listado de fichas firmadas, descarga del PDF y consulta de reportes. Ver la evidencia de QA en `VERIFICACION_CALIDAD.md`.

### 2026-12-15 — Creación de una base exclusiva de QA en Neon

- Responsable y ventana. Codex por solicitud del usuario, alrededor de las 12:46 en `America/Guatemala`.
- Destino. Base `nuevos_horizontes_qa` en el endpoint directo `ep-curly-cell-b5sfu6wa`, correspondiente a la rama de Neon configurada para pruebas. La operación usó la base de mantenimiento `postgres`.
- Resultado. Se creó desde `template0` y se comprobó por TLS el nombre de la base, la ausencia del esquema `new_horizons` y cero tablas en `public`. La nueva base partió vacía. No se aplicaron migraciones, no se cargaron semillas y no se modificó la configuración de la aplicación.
- Referencia del repositorio. `refactorizacion/modulos-atencion` en `6795b99`. Pendiente preparar el esquema y los datos sintéticos de QA en la nueva base.

### 2026-12-15 — Integración de main en módulos de atención

- Alcance. Se integró `origin/main` en `9a02763` (PR #67 de Ficha Inicial). Se conservaron los registros de Atención y Admisión al resolver los conflictos de historial y calidad.
- Verificación. Pasaron `pnpm run check` y cinco pruebas de Admisión en PostgreSQL local desechable. El detalle consta en `VERIFICACION_CALIDAD.md`.
- Rama. `refactorizacion/modulos-atencion`. Destino de un eventual push `origin/refactorizacion/modulos-atencion`.

### 2026-12-13 — Corrección del SQL del arnés documental

- Alcance: el test integral deriva el área desde `tipo_formulario`, conforme al esquema vigente; se registró el resultado del ensayo aislado en `VERIFICACION_CALIDAD.md`.
- Decisiones: D-29 sigue pendiente; no se modificó autenticación ni se omitieron guards.
- Verificación: consulta de solo lectura correcta en clon Docker; `node --check` y arquitectura de Documentos 6/6. La suite HTTP queda bloqueada porque carece de sesión válida: 2/12 escenarios pasaron; los restantes fallaron principalmente por 401 y en cascada, además del SQL obsoleto ya corregido.
- Rama: `refactorizacion/modulos-atencion`.
- Push: publicados en `origin/refactorizacion/modulos-atencion` los commits `1018d79` y `2b537d6`.
- Pendientes: preparar una sesión de prueba válida con capacidades acordes al contrato de Seguridad y resolver D-29.


### 2026-12-13 — Regresión local de Medicina, Albergue y Guardería

- Alcance: repetición de tres suites PostgreSQL reversibles de Frente C contra el Docker local `nh_frente_c_demo`, con datos sintéticos.
- Decisiones: ninguna; no se consultó ni modificó Neon.
- Verificación: suites de Medicina, Albergue y responsables de Guardería, 3/3 aprobadas. Evidencia y límites en `VERIFICACION_CALIDAD.md`.
- Rama: `refactorizacion/modulos-atencion`.
- Push: publicado en `origin/refactorizacion/modulos-atencion`, commit `463b8a1`.
- Pendientes: recorridos React/API autenticados, Documentos, Psicología y dependencias D-25–D-33.

### 2026-12-13 — Regresión para correcciones personales vencidas

- Alcance: se añadió una prueba de repositorio para impedir la edición de fichas confirmadas sin autorización personal aprobada y vigente.
- Decisiones: D-02 para la vigencia; D-25 permanece pendiente y no se alteró el contrato de contexto.
- Verificación: suite dirigida 5/5; `pnpm run check` aprobado con backend 45 suites/233 pruebas, frontend 49 archivos/325 pruebas y builds API/web. 3 suites backend, 8 pruebas backend, 3 archivos frontend y 3 pruebas frontend omitidas.
- Rama: `refactorizacion/modulos-atencion`.
- Push: publicado en `origin/refactorizacion/modulos-atencion`, commit `b0f0c91`.
- Pendientes: E2E desde React, cobertura por otros roles/áreas y cierre de D-25.

### 2026-12-13 — Sincronización de Frente C y control del inventario

- Alcance: integración del `origin/main` actualizado hasta `411ed5d` y ajuste de expectativas de la prueba del inventario para la migración 058.
- Decisiones: ninguna.
- Verificación: `pnpm run check` aprobado; la base permanece `NO_VERIFICADO` y no se aplicó ninguna migración.
- Rama: `refactorizacion/modulos-atencion`.
- Push: publicado en `origin/refactorizacion/modulos-atencion`, commit `0313bcf`.
- Pendientes: compatibilidad de la migración 058 en base aislada y verificaciones PostgreSQL/E2E de Frente C.

### 2026-12-12 — Integración de main en Ficha Inicial

- Alcance. Se integró `origin/main` en `411ed5d`, con los cambios de Reportes y la migración 058. El conflicto de calidad se resolvió conservando la evidencia de Secretaría y de los demás módulos. Se actualizaron los conteos esperados del inventario.
- Verificación. Pasaron `pnpm run check` y seis pruebas de Admisión y DPI en PostgreSQL desechable. El detalle consta en `VERIFICACION_CALIDAD.md`.
- Rama. `refactorizacion/ficha_inicial`. Destino de un eventual push `origin/refactorizacion/ficha_inicial`.

### 2026-12-11 — Reportes institucionales y Ficha Inicial

- Alcance. Consolidado, listados anual y MINGOB, captura de acción inicial, permisos, exportación e impresión.
- Migraciones. La 058 incorpora la acción de primera atención. La semilla 003 actualiza los permisos de impresión.
- Verificación. Pasaron 26 pruebas de backend, 3 de frontend y la conciliación con PostgreSQL local después de integrar `cbbc048`.
- Rama de publicación. `trabajo/d-reportes-fuentes-20261210`.
- Pendientes. Verificación con sesión real en navegador y ampliación de «Otro» a los demás campos de captura.

### 2026-12-11 — Integración de main y validación de campos de Psicología

- Alcance: se integró `origin/main` a `refactorizacion/modulos-atencion` y se protegieron las altas/ediciones de Psicología de mujeres contra dos campos cuyas columnas retiró 041. Se devuelve validación por campo antes del SQL de detalle; no se altera su regla ni se finge persistencia.
- Decisiones: D-28 permanece pendiente para acordar la fuente y persistencia de los conteos familiares.
- Verificación: `pnpm run check` aprobado; prueba dirigida del validador/repositorio, 2 suites/6 pruebas aprobadas. Sin escrituras en Neon. Ver `VERIFICACION_CALIDAD.md`.
- Rama: `refactorizacion/modulos-atencion`. Push previsto: `origin/refactorizacion/modulos-atencion`.
- Pendientes: habilitar el guardado de esos campos tras resolver D-28 y completar confirmación de Psicología.

### 2026-12-10 — Regresión PostgreSQL local de Frente C

- Alcance: se registró la regresión del arnés de esquema consolidado y las suites locales de Medicina, Albergue y responsables de Guardería.
- Decisiones: ninguna nueva; no se aplicaron cambios de esquema ni se modificó Neon.
- Verificación: `node --test test/admision-consolidada.integration.cjs` (4/4); pruebas PostgreSQL reversibles de Medicina, Albergue y responsables de Guardería en `nh_frente_c_demo` (3/3). Ver `VERIFICACION_CALIDAD.md` para cobertura y límites.
- Rama: `refactorizacion/modulos-atencion`. Push previsto: `origin/refactorizacion/modulos-atencion`.
- Pendientes: HTTP de escritura autenticado de Legal, recorrido integrado React/API y autorización completa por rol.

### 2026-12-10 — Verificación del listado compartido de Psicología

- Alcance: se verificó la consulta SQL autorizada de `PSICOLOGIA_MUJER` con dos registros sintéticos y área derivada del tipo; se separó el pendiente de D-28 del problema de columna retirada.
- Decisiones: D-28 y D-25 siguen pendientes para fotografía histórica e integración de interfaz/permisos.
- Verificación: lectura de repositorio en `nh_frente_c_demo`, Docker local, sin escritura ni `42703`; ver `VERIFICACION_CALIDAD.md`.
- Rama: `refactorizacion/modulos-atencion`. Push: pendiente a `origin/refactorizacion/modulos-atencion`.
- Pendientes: recorrido React/HTTP por rol y resolución D-28.

### 2026-12-10 — Proyección vigente de áreas en Legal

- Alcance: listados y detalle de referencias Legal derivan `areaId` desde el catálogo vigente; la suite ORM registra `TipoFormularioEntity` y se documenta el bloqueo de autenticación de su montaje HTTP.
- Decisiones: ninguna nueva; D-25 y la política de sesión de B permanecen vigentes.
- Verificación: `pnpm run build:api` y `pnpm test` aprobados (43 suites, 216 pruebas; 3 suites y 8 pruebas omitidas). Lecturas TypeORM sin escritura en Docker: Legal 5 fichas/3 referencias, Social 5 fichas. La suite Legal HTTP recibe 401 sin sesión y no acredita los casos funcionales.
- Rama: `refactorizacion/modulos-atencion`. Push: pendiente a `origin/refactorizacion/modulos-atencion`.
- Pendientes: integrar una sesión válida de prueba con B y repetir el recorrido de Legal.

### 2026-12-10 — Verificación integrada de Frente C

- Alcance: se ejecutó el control integrado en `refactorizacion/modulos-atencion` tras integrar los cambios remotos.
- Decisiones: ninguna nueva; D-25 y las demás dependencias institucionales permanecen abiertas.
- Verificación: `pnpm run check` aprobó inventario (55 migraciones, 5 pruebas), typecheck, backend (43 suites/216 pruebas), frontend (49 archivos/324 pruebas) y builds API/web. BD `NO_VERIFICADO`; no se ejecutaron escrituras.
- Rama: `refactorizacion/modulos-atencion`. Push: la rama ya está publicada; este registro queda como cambio local pendiente de publicación en `origin/refactorizacion/modulos-atencion`.
- Pendientes: E2E con datos sintéticos en Docker, permisos efectivos y compatibilidad persistida por módulo.

### 2026-12-10 — Sincronización previa al push de Frente C

- Alcance: se incorporaron los commits remotos `f81726a` y `608612d` en la rama local mediante el merge `ce89edf`; se resolvió el conflicto de `INTEGRACION_MODULOS.md` preservando los contratos y pendientes de ambos lados.
- Decisiones: se mantienen D-25 y D-28–D-33 pendientes según el alcance documentado; sin cambios de código ni base de datos.
- Verificación: referencias remotas actualizadas, conflicto resuelto y `git diff --check` aprobado. No se ejecutaron pruebas de aplicación para esta integración documental.
- Rama: `refactorizacion/modulos-atencion`. Push: pendiente a `origin/refactorizacion/modulos-atencion`.
- Pendientes: confirmar estado limpio y publicar sin force-push.

### 2026-12-09 — Actualización del tablero del Frente C

- Alcance: se vinculó en `PLANES_TECNICOS.md` la corrección parcial de cabeceras ORM con el commit `3c44876` y la evidencia existente; las tareas integrales permanecen abiertas.
- Decisiones: D-25, D-32 y D-33 continúan pendientes; no se modifica esquema ni contrato compartido.
- Verificación: `git diff --check` aprobado.
- Rama: `refactorizacion/modulos-atencion`. Push: no realizado. Destino eventual `origin/refactorizacion/modulos-atencion`.
- Pendientes: el detalle está en el tablero y `VERIFICACION_CALIDAD.md`.

### 2026-12-09 — Compatibilidad ORM y fixtures del Frente C

- Alcance: la entidad y lecturas TypeORM de Legal, Social y Guardería derivan el área desde `tipo_formulario`; se alinean sus altas con las columnas vigentes y no se copia identidad del perfil mientras D-33 siga pendiente. Se actualizan fixtures locales de Legal, Social y registros de área para las migraciones consolidadas.
- Decisiones: D-25 y D-33 quedan pendientes; no se cambió el contrato público de Evolución ni se inventó la fuente de identidad.
- Verificación: `pnpm check` aprobado (55 migraciones inventariadas, 5 pruebas de migración, 43 suites/216 pruebas API, 49 archivos/324 pruebas web, compilaciones API/web). PostgreSQL 16 Docker efímero cargó las fixtures de Legal (1 formulario), Social (9 entradas) y registros de área; lecturas ORM de Legal/Social/Guardería se comprobaron sólo en lectura. La suite HTTP de áreas aún devuelve 401 porque sus pruebas no aportan sesión tras integrar Seguridad; no se declara E2E aprobada.
- Rama: `refactorizacion/modulos-atencion`. Push: no realizado. Destino eventual `origin/refactorizacion/modulos-atencion`.
- Pendientes: contrato y autorización de Evolución con A/B; fotografía histórica de identidad con A; catálogo clínico D-32 con B; no se modificó Neon.

### 2026-12-09 — Integración de main en módulos de atención

- Alcance: fusión de `origin/main` en `27b6450`. Incorpora Admisión y Seguridad y concilia 21 archivos en conflicto. Conserva la identidad histórica de Medicina, la recuperación ante respuestas inciertas y la validación de contexto infantil de Guardería. Integra paginación, firma por cuenta y autorización y auditoría de `main`.
- Continuidad: [contratos, protecciones y pendientes por módulo](INTEGRACION_MODULOS.md#continuidad-en-refactorizacionmodulos-atencion).
- Decisiones: D-02, D-24 y D-27. Se renumeran a D-25–D-31 las siete entradas del Frente C que colisionaban con D-17–D-23 de Admisión.
- Verificación: control integrado y ensayos locales de Admisión, Guardería, DPI y transporte documental. Véase `VERIFICACION_CALIDAD.md`.
- Rama: `refactorizacion/modulos-atencion`. Push: sin publicación. Destino eventual `origin/refactorizacion/modulos-atencion`.
- Pendientes: pruebas de Neon y recorridos autorizados de las rutas pendientes del Frente C.

### 2026-12-08 — Publicación del avance del Frente C

- Alcance: correcciones de compatibilidad, validación de fichas y recuperación ante respuestas inciertas en módulos de atención, Guardería, Albergue y Documentos. Incluye ajustes de autenticación en rutas del Frente C y evidencia de las pruebas de Hoja Evolutiva.
- Decisiones: D-27 para Medicina y D-31 para Guardería. El alcance de Ficha Inicial de Guardería está documentado y su integración sigue pendiente.
- Verificación: en el último cambio de Albergue pasaron 19 pruebas de React en seis archivos y `pnpm run typecheck:web`. Las pruebas previas y los límites de verificación en Neon constan en `VERIFICACION_CALIDAD.md`.
- Rama: `refactorizacion/modulos-atencion`.
- Push: publicado en `origin/refactorizacion/modulos-atencion` en `094facd`. Último commit funcional de la entrega `e4609f7`.
- Pendientes: autorización efectiva con Seguridad, integración de Ficha Inicial con Admisión y Seguridad y decisiones de negocio y almacenamiento abiertas registradas en `DECISIONES_Y_DUDAS.md`.


### 2026-12-08 — Actualización del laboratorio y validación del Frente C

- Alcance: adaptación de transiciones de Albergue, lectura de paternidad y resumen Social; ajuste parcial de Medicina. Sin cambios a las migraciones versionadas ni en la base de referencia.
- D-01: Codex aplicó 045/046 durante la ventana de ensayo de 00:40 a 00:46 en `America/Guatemala`. Proyecto `nuevos-horizontes-validacion-aislada` (`orange-fog-06139695`), rama `validacion`, base `nh_validacion_aislada`. Fuente `refactorizacion/modulos-atencion` en `145fda7` con scripts heredados de `e5c465f`; manifiesto SHA-256 `b2396ea0224d47b7a9f923abb89b5d5adb429889a4dbab4bc02995f825733a8c`.
- Scripts: `045_correo_activo_reportes_iniciales.sql`, SHA-256 `6d1236f5c821fdbec03d23f6c842a7d74246969079cca4a050447a5a18c33f9f`; `046_descarte_ficha_inicial.sql`, SHA-256 `f1832797eb482040940327c7bc8bc6aa9ddea92afca2b6de14ee9e0e2d284003`. Se comprobó que no estaban presentes antes de aplicar y se verificaron sus efectos después.
- Recuperación del laboratorio: instalación versionada hasta 044 y regeneración de semillas sintéticas. No se tomó un respaldo de datos institucionales porque el laboratorio no contiene datos institucionales. No se ensayó una restauración en esta ronda.
- Verificación y límites: `VERIFICACION_CALIDAD.md`; decisiones D-26/D-27 y dependencias con A/B.
- Rama: `refactorizacion/modulos-atencion`. Destino eventual `origin/refactorizacion/modulos-atencion`, pendiente de revisión. Sin push.

### 2026-12-08 — Primeras correcciones del Frente C

- Alcance: consulta interna de Evolución para Social por expediente y área, sesión en Documentos y transporte autenticado de PDF, y actualización de las pruebas de Legal, Guardería y Social. Se registraron los contratos pendientes con A/B.
- Decisiones: D-02, D-03, D-09 y D-25. Los cambios no incluyeron migraciones ni reasignación de permisos.
- Verificación: compilaciones API/web, prueba transaccional con rollback en Neon aislado, pruebas de autenticación documental y suites dirigidas. Evidencia y límites en `VERIFICACION_CALIDAD.md`.
- Rama: `refactorizacion/modulos-atencion`. Commits de módulo `547fe6e`, `2ef5391`, `f54999c`, `9546e6d`, `31fc758`.
- Publicación: pendiente de revisión. Destino eventual `origin/refactorizacion/modulos-atencion`. Sin fusión ni push a `main`.

### 2026-12-08 — Integración de main en Ficha Inicial

- Alcance: incorpora la autorización y auditoría por cuenta autenticada de main junto con la captura estructurada de Admisión. Los cuatro scripts de Admisión pasan de 047–050 a 054–057 conservando sus hashes y nombres históricos en el manifiesto.
- Decisiones: D-01, D-02, D-04, D-16, D-17, D-19, D-22 y D-23.
- Verificación: control integrado, inventario de 55 migraciones y dos ensayos de Admisión y DPI en PostgreSQL desechable aprobados.
- Rama: `refactorizacion/ficha_inicial`. Push: no solicitado. Aplicación en ambientes compartidos pendiente de conciliación.

### 2026-12-08 — Captura estructurada y narrativas previas a confirmación

- Alcance: backend de Beneficiarias/Ficha Inicial; demografía por catálogo, período/vínculo de riesgo, reapertura documental, captura parcial y narrativas canónicas. Seguimiento se conserva en JSONB de secciones. Repositorio de escritura separado de la reconstrucción de lectura, conservando la transacción de página.
- Decisiones: D-04, D-17, D-19, D-20, D-21, D-22 y D-23. Nuevas migraciones 049/050 preparadas; sin despliegue compartido.
- Verificación: API compilada; ensayo PostgreSQL 16 desechable completo aprobado, incluyendo hijos, concurrencia, auditoría y rollback. Control integrado: 121 pruebas backend aprobadas; persisten 23 fallos frontend de la línea base. Detalle en VERIFICACION_CALIDAD.md.
- Rama: `refactorizacion/ficha_inicial`; cambios locales sin commit. Push: no solicitado ni ejecutado, sin destino de publicación en esta entrega.
- Pendientes: confirmación integral excluida por el usuario; Seguridad/actor automático e integración frontend fuera del alcance; despliegue de 047–050 pendiente. No se declara cerrado el bloque A integral.

### 2026-12-08 — Agresores y referencias de Ficha Inicial

- Alcance: entidades de persona relacionada, perfil y fotografía del agresor; origen y destinos de referencias. Se conserva el contrato individual actual y la transacción de página.
- Verificación: API compilada, 33 pruebas unitarias aprobadas y ensayo PostgreSQL desechable completo aprobado para alta, edición, reapertura y retiro lógico. Revisión del bloque A registrada en PLANES_TECNICOS.md; no se declara cerrado.
- Rama: `refactorizacion/ficha_inicial`, cambios locales sin commit ni push. Sin aplicación de migraciones ni escritura en base compartida en esta entrega.
- Pendientes: confirmación integral y restantes desajustes de campos enumerados en el plan; Seguridad e interfaz se coordinan por separado.

### 2026-12-07 — Compatibilidad y ensayo local del backend de Admisión

- Alcance: documentos y residencia de Beneficiarias, nombres consolidados de Ficha Inicial, edición básica de identidad, motivo opcional del descarte y desregistro del proceso automático pendiente de actor. Se conserva el trabajo local previo. No constituye el cierre del bloque A.
- Decisiones: D-16, D-17; Seguridad se integra en el frente paralelo.
- Verificación: API compilada; ensayo de repositorios en PostgreSQL 16 con esquema y migraciones completos aprobado. Backend: 120 pruebas aprobadas. Control integrado fallido por 23 pruebas frontend de Legal/Social/Guardería; detalle en VERIFICACION_CALIDAD.md.
- Rama: `refactorizacion/ficha_inicial`; cambios locales sin commit ni push. No se publica en este alcance.
- Pendientes: relaciones estructuradas completas, fotografía/confirmación integral, integración de autorización y actor automático; no se aplicó 047 a ambiente compartido.

### 2026-12-07 — Semilla sintética de Beneficiarias aplicada

- Autorización: usuario responsable del proyecto, confirmación explícita de la semilla actual con DPI ficticios y del usuario auditor activo; D-18.
- Destino verificado: `nuevos_horizontes_refactor_pruebas_20261207`, conexión de desarrollo configurada; no se utilizó la base histórica ni se aplicaron migraciones.
- Responsable de ejecución: Codex; actor de auditoría activo verificado `manuel_dominguez`. Ventana: 22:44:04–22:44:07, `America/Guatemala`.
- Fuente: rama `refactorizacion/ficha_inicial`, HEAD `a556286`, árbol local en desarrollo. Archivo `database/seeds/001_persona1_datos_sinteticos.sql`, SHA-256 `4d63d8ecce5b0c858135be008a9cfb99608517355fe0701f8f3915cea3dc3b2d`.
- Ejecución: `psql` con `ON_ERROR_STOP=1`, base objetivo y actor explícitos; transacción terminada con `COMMIT`. Antes de la carga los seis conteos de la semilla estaban en cero.
- Resultado verificado por lectura posterior: 5 perfiles, 5 expedientes, 5 Fichas Iniciales en borrador con el actor esperado, 5 DPI ficticios, 5 fotografías y 30 secciones narrativas. Se observaron 60 entradas de auditoría de la carga con el actor y motivo esperados.
- Límites: las fichas siguen en borrador; no se confirmó atención ni se crearon cuentas. No se repitió la semilla para probar idempotencia en la base compartida. Sin commit ni push de esta ejecución.
### 2026-12-08 — Traspaso local de B.1 y captura de fichas

- Alcance: inventario, aplicación parcial de la matriz, asignaciones vigentes, firma por cuenta, Guardería, captura de Ficha Inicial, Medicina y Psicología, y API de correcciones.
- Decisiones: D-04 y acuerdos de autorización registrados en `DECISIONES_Y_DUDAS.md`. Plan de continuidad en `PLANES_TECNICOS.md` y evidencia en `VERIFICACION_CALIDAD.md`.
- Rama y publicación: trabajo sin confirmar en `main`, base `e5c465f`. Este traspaso no incluye commit ni push. Las entradas de Neon de este historial corresponden a operaciones anteriores.
- Pendientes: completar Ficha Inicial y Psicología, integrar correcciones en la interfaz y terminar la comprobación por operación de B.1.

### 2026-12-08 — Neon: protecciones de asignaciones adicionales

- Ambiente: `nuevos_horizontes_refactor_pruebas_20261207`. Responsable: Julio Tzicap; aplicación por asistente autorizada expresamente en chat.
- Origen: main e5c465f con cambios locales; script `protecciones-asignaciones.sql` fuera del manifiesto, SHA-256 `9b12d31c18aa01cca4136a58da554394198b636fe3b27b4a72c7dd81532601e1`. No reaplicar; pendiente versionar con numeración coordinada y evidencia completa D-01.
- Previo: inspección de funciones existentes `auditar` e `impedir_borrado`; ensayo DDL con rollback aprobado. Respaldo y ventana no acreditados; el script no forma parte del manifiesto y no se validó mediante su verificador.
- Resultado: aplicado. Triggers comprobados: `auditoria`, `sin_borrado`, `validar_asignacion`. Se exige actor activo con capacidad `asignar:roles_ambitos`, autor coherente y área compatible; se conserva la asignación histórica y se permite únicamente revocación auditada. El rol principal heredado no se modifica.
- No se insertaron asignaciones ni se modificaron cuentas, expedientes o datos clínicos. Pendiente prueba funcional de triggers con datos aislados y cierre de integración B; la existencia de triggers no acredita sus resultados en todos los casos.

### 2026-12-08 — Neon: creación persistente de asignaciones de Seguridad

- Ambiente: `nuevos_horizontes_refactor_pruebas_20261207`. Responsable: Julio Tzicap; ejecución por asistente con autorización expresa posterior al ensayo revertido.
- Origen: main e5c465f y script local `asignaciones-seguridad-propuesta.sql`, SHA-256 `c1fc5c7cc58438672e5dbffeec8359207bc472ab49e600550b3850c56c312953`. Pendiente incorporar copia exacta al inventario con numeración coordinada; no reaplicar.
- Previo: ausencia de tabla comprobada; ensayo anterior con rollback exitoso. Respaldo y ventana no acreditados. El script aún no pertenece al manifiesto; verificador de inventario no aplicado a este archivo.
- Resultado: aplicada con COMMIT. Verificación posterior: `to_regclass` devuelve `new_horizons.usuario_rol_asignacion`. Se crean la tabla, sus restricciones y tres índices; sin backfill ni cambios de catálogos, usuarios o expedientes.
- Incidencias y siguiente acción: estructura básica creada; completar evidencia de índices y restricciones, auditoría y políticas de asignación, integración ORM y pruebas antes de habilitar el flujo. No acredita cierre de B ni preparación productiva.

### 2026-12-08 — Neon: ensayo revertido de estructura de asignaciones

- Ambiente: `nuevos_horizontes_refactor_pruebas_20261207`. Responsable: Julio Tzicap, ejecución autorizada en chat mediante asistente.
- Origen: main, e5c465f, con cambios locales. Borrador fuera del manifiesto: `asignaciones-seguridad-propuesta.sql`, SHA-256 `4a9878ba021950149646c830db908005911026a7fc7230d872165a131fed6134`.
- Operación: ejecución literal del borrador con BEGIN/ROLLBACK; no se cambió a COMMIT. No se invocó aplicación de migración ni verificador del manifiesto, al no formar parte del inventario. Respaldo/ventana para despliegue persistente no acreditados; no se realizó despliegue persistente.
- Resultado: PostgreSQL aceptó el DDL y revirtió la transacción. Consulta posterior `to_regclass` devolvió NULL: la tabla no quedó creada. No se insertaron usuarios ni registros institucionales.
- Pendiente: completar auditoría, restricciones, pruebas y revisión antes de incorporar una migración definitiva. Este ensayo no cierra B ni acredita funcionamiento productivo.

### 2026-12-07 — Instalación en Neon aislado y primeras pruebas

- Responsable de ejecución: Codex, con autorización del usuario en el chat. Ventana aproximada de 16:28 a 16:44 en `America/Guatemala`.
- Destino: proyecto `nuevos-horizontes-validacion-aislada` (`orange-fog-06139695`), rama `validacion`, base nueva `nh_validacion_aislada`. Se verificó que el esquema institucional no existía antes de instalar. El punto de partida recuperable son los dos esquemas base y el plan versionado; no se requirió respaldo previo de datos porque la base estaba vacía.
- Fuente: `main` en `1e7d05b`, `database/migrations/manifest.json` con SHA-256 `af493238ae6123475d9d20fbcd047cf747b8b3b1fb15363bcae3ca06e7fb5dd1`. Aplicación completa de las 40 migraciones del plan hasta 044, con 025 y 029 sustituidas en instalación limpia.
- Verificación posterior: matriz aprobada, 22 cuentas sintéticas, cinco expedientes y cinco fichas de prueba. Newman ejecutó 109 solicitudes con 107 resultados esperados y dos incompatibilidades de esquema reproducidas. El login, la revocación y el límite de intentos quedaron comprobados.
- Publicación: registro incluido en `origin/main` hasta `4d12475`, tras autorización expresa en el chat. No hubo cambios en la rama de Neon de referencia.

### 2026-12-07 — Consolidación de main y autenticación de entrada

- Alcance: cierre del merge pendiente y respaldo íntegro de autenticación. Beneficiarias y Ficha Inicial exigen sesión válida. El registro técnico de errores incluye la plantilla de ruta.
- Decisiones: D-02 y D-15. No se reasignaron capacidades ni se aplicaron migraciones.
- Verificación: compilación del API, verificación de inventario y solicitudes HTTP sin sesión y con token inválido contra el backend conectado a Neon en solo lectura. El alcance del QA y los bloqueos restantes constan en VERIFICACION_CALIDAD.md.
- Rama: `main` local, a partir de `origin/main` en `5526d5c`.
- Publicación: `66ff94b` y `1e7d05b` incluidos en `origin/main` hasta `4d12475`, tras autorización expresa en el chat. El dictamen de implementación sigue pendiente de los bloqueos documentados.

### 2026-12-07 — Roles y semillas de capacitación

- Alcance: semilla idempotente de 22 roles, 25 acciones, 44 recursos y 210 capacidades aprobadas; semilla separada de cinco perfiles, expedientes y fichas iniciales en borrador. No se versionan contraseñas, hashes utilizables, correos ni documentos de identidad.
- Decisión: el usuario confirmó el catálogo requerido y aprobó el correo de la cuenta administrativa sólo para probar recuperación de contraseña. La semilla no lo replica ni lo marca como verificado.
- Verificación: dos ejecuciones locales consecutivas conservaron 22 roles, 210 capacidades, 5 perfiles, 5 expedientes, 5 fichas y 15 auditorías. Roles y matriz se aplicaron en Neon a las 14:46:42 de Guatemala; Dirección quedó sin escritura y Albergue sin documentos.
- Ambiente: `nuevos_horizontes_refactor_pruebas_20261207`; la base anterior no fue modificada. No se crearon usuarios ni datos de expedientes en Neon.
- Límite: los controles dinámicos deben comprobarse ruta por ruta. El SQL externo quedó validado localmente, pero las 33 cuentas aún no se han creado en Neon.
- Adaptación posterior: el SQL privado externo se ajustó al nombre de la base refactorizada y crea primero su administrador como actor de las 33 auditorías. La prueba local confirmó 33 cuentas, 33 auditorías, 33 hashes válidos y rollback total al repetir. No se ejecutó el lote de cuentas en Neon y el archivo privado permanece fuera del repositorio.
- Rama y publicación: `main`, cambios locales sin commit ni push; destino futuro `origin/main` sujeto a revisión.

### 2026-12-07 — Base de pruebas reconstruida con plan de migraciones

- Alcance: plan reproducible para instalaciones limpias, validación de sustituciones históricas y reconstrucción autorizada de una base nueva en Neon. Los 42 SQL y sus hashes permanecen intactos; se ejecutan 40, omitiendo `025` y `029` porque `042` y `038` los sustituyen en el esquema final.
- Decisión: opción 1 de D-15 confirmada por el usuario responsable del proyecto. Se conserva `nuevos_horizontes_pruebas` y se crea `nuevos_horizontes_refactor_pruebas_20261207`; no se trasladan ni concilian automáticamente sus datos.
- Verificación: `pnpm run check:migrations` aprobado; dos reconstrucciones PostgreSQL locales aprobadas; ejecución remota completa hasta `044`. La base nueva quedó con 105 tablas, 82 funciones, objetos finales presentes, cero beneficiarias y cero usuarios. La anterior permaneció con 89 tablas y 39 beneficiarias. El backend aprobó 112 pruebas y el frontend 248; el `check` global quedó rojo por 23 expectativas de interfaz de Legal, Social y Guardería ajenas a estos archivos, registradas en `VERIFICACION_CALIDAD.md`.
- Resguardo y momento: la base anterior no fue alterada y permanece disponible; intervención finalizada el 2026-12-07 a las 14:30:48 de Guatemala. No se imprimieron ni documentaron secretos o datos personales.
- Rama y publicación: `main`, base local `f4cca75`; cambios de código y documentación aún sin commit ni push. Destino de una publicación futura: `origin/main`, sujeto a revisión del equipo.
- Pendiente: configurar la aplicación de pruebas para apuntar a la base nueva cuando el equipo lo decida. La conciliación de los 39 expedientes anteriores y la comprobación funcional completa de permisos pertenecen a trabajos separados.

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

## 2026-12-09 — Contexto profesional y error del catálogo clínico

- Alcance: Medicina y Psicología toman `employeeId` de la sesión autenticada; ante error en el catálogo, muestran el motivo/reintento y bloquean el alta sin afectar la consulta de fichas existentes. No se cambió API, guard, permiso ni matriz institucional. La política de `GET /tipos-formulario` queda pendiente en D-32.
- Verificación: `pnpm check` completo; manifiesto 55 válido y 5 pruebas de inventario aprobadas; API 43 suites/216 aprobadas y 8 omitidas; web 49 archivos/322 aprobadas y 3 omitidas; compilaciones API y web aprobadas. Las 4 suites clínicas dirigidas pasaron 25 pruebas.
- Commits: código `c36630f`; documentación de evidencia y dependencia registrada en el commit que acompaña este cambio.
- Rama y destino: `refactorizacion/modulos-atencion`; commits locales para revisión del Frente C, sin push ni fusión.

## 2026-12-09 — Prueba UI de nueva versión documental

- Alcance: prueba de React que verifica el multipart de una segunda versión, con archivo, motivo, ficha y documento anterior. No sustituye la prueba real de Chrome ni decide almacenamiento institucional.
- Verificación: suite `DocumentsPage.test.tsx`, 20 pruebas aprobadas; `git diff --check` limpio.
- Commit: `ac6e8e1`.
- Rama y destino: `refactorizacion/modulos-atencion`; cambio local para revisión, sin push ni fusión.

## 2026-12-09 — Prueba UI de descarga documental

- Alcance: se verifica la transformación del PDF a `Blob` y la descarga por enlace del navegador. No se presenta como recorrido E2E de Chrome ni como prueba de almacenamiento institucional.
- Verificación: `pnpm --dir frontend run check`; TypeScript y build correctos, 324 pruebas aprobadas, 3 omitidas; suite de Documentos 21 aprobadas.
- Commit: `8f5130b`.
- Rama y destino: `refactorizacion/modulos-atencion`; cambio local para revisión, sin push ni fusión.

## 2026-12-13 — Alineación de pruebas del Frente C con esquema vigente

- Alcance: inspección de equivalencias del esquema local sin escrituras; actualización de pruebas para dejar de consultar `identidad_al_atender` y `documento_area.formulario_id`; registro de dependencias pendientes en los documentos canónicos. No se modificó código de producción ni se aplicaron migraciones.
- Verificación: `pnpm run build` correcto; `pnpm run test:all`: backend 45 suites aprobadas y 3 omitidas (233 pruebas aprobadas, 8 omitidas), frontend 49 archivos aprobados y 3 omitidos (325 pruebas aprobadas, 3 omitidas); `node --check` y `git diff --check` correctos. Pruebas de integración con PostgreSQL no ejecutadas.
- Rama y destino del push: `refactorizacion/modulos-atencion` → `origin/refactorizacion/modulos-atencion`; sin fusión a `main`.
