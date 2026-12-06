# Verificación y calidad

## Consolidado administrativo consultable — 2026-12-04

`GET /api/v1/reportes/administracion` se verificó con año obligatorio, mes
opcional, rangos de edad no superpuestos y los 17 bloques aprobados. La
migración 119 agrega `MUNICIPIO`, `MUJER` y `DESCONOCIDO`; la captura posterior
en Ficha Inicial permanece fuera de alcance.

`scripts/test-reportes-administracion.cjs` creó una base PostgreSQL local
temporal, restauró el esquema y catálogos, aplicó la migración, comprobó sus
valores y ejecutó la consulta consolidada real. La base temporal se eliminó al
finalizar. `pnpm run check` aprobó 87 pruebas backend, 273 frontend, inventario
de 117 migraciones, tipos y compilaciones API/web. OpenAPI es JSON válido y
`git diff --check` no reportó errores.

## Backend de Reportes — 2026-12-04

El módulo conserva únicamente el catálogo administrativo de valores “Otro” de
Ficha Inicial. La consulta dejó de cargar todas las secciones en memoria: el
repositorio agrega valores, variantes y cantidades mediante SQL JSONB
parametrizado. La actualización de etiqueta mantiene actor, motivo, reloj y
conteo dentro de una transacción. La restricción heredada de Administración
General se aisló en un guard y no se presenta como matriz definitiva.

Ocho pruebas unitarias de Reportes aprobaron servicio, repositorio y guard. El
`pnpm run check` completo aprobó 83 pruebas backend, 273 frontend, inventario de
116 migraciones, tipos y compilaciones API/web. La consulta de agregación se
ejecutó contra la base PostgreSQL local en modo de sólo lectura. D-06 continúa
pendiente y estas pruebas no acreditan informes consolidados, exportación ni
autorización productiva.

## Servicios sin SQL y uso efectivo de vistas — 2026-12-04

La prueba `src/servicios-sin-sql.spec.ts` recorre los servicios del backend y
rechaza `query`, `createQueryBuilder` y `getRepository` en servicios,
controladores y guards, incluido Seguridad. Los servicios quedaron como
orquestadores y las consultas se concentran en repositorios.

`v_estado_estancia_albergue` pasó a ser consumida por las consultas de listado,
resumen y salidas pendientes. `node --env-file=.env
scripts/test-estado-albergue-derivado.cjs` restauró una base PostgreSQL local
desechable y verificó estado derivado y protección de históricos. El `pnpm run
check` completo también aprobó 273 pruebas frontend, tipos, inventario de 116
migraciones y compilaciones API/web.

## Refactorización local de Seguridad — 2026-12-04

El contrato existente de Bearer/JWT, sesión revocable de 15 minutos, Argon2id,
cambio obligatorio y administración de cuentas se conservó. `SeguridadService`
pasó de 561 a 200 líneas; las consultas y transacciones se separaron en
repositorios de usuarios, sesiones y autorización. Los cuatro guards dejaron de
consultar directamente la base de datos y los parámetros administrativos usan
el pipe de `bigint` textual.

`pnpm run check` aprobó 77 pruebas Jest, 273 pruebas Vitest, tipos, inventario de
116 migraciones y compilaciones API/web. Cinco pruebas nuevas cubren login,
mensaje indistinguible de credenciales, autodesactivación, cambio de contraseña
y logout revocado. No se ejecutó la suite HTTP/PostgreSQL de usuarios de
demostración porque su ejecutor canónico actual requiere PowerShell/Windows. La
prueba no acredita producción: D-02 y el bloqueo de `main.ts` permanecen.

## Compatibilidad del backend con el esquema consolidado — 2026-12-04

Se verificaron Formularios, Documentos, Beneficiarias/Ficha Inicial y Albergue
después de retirar sus dependencias de columnas y catálogos heredados. El comando
`pnpm run check` aprobó el inventario de 116 migraciones, TypeScript web, 70
pruebas Jest, 273 pruebas Vitest y las compilaciones de API y web. La prueba
`node --test test/documentos-arquitectura.unit.cjs` confirmó que el contrato
público documental expone expediente y área sin filtrar metadatos internos.

`node --env-file=.env scripts/test-esquema-base.cjs` creó una base PostgreSQL
local desechable, restauró el esquema consolidado, cargó sus catálogos y confirmó
su equivalencia con la base local; la base temporal fue eliminada al finalizar.
También se validó la sintaxis JSON de OpenAPI y de todas las colecciones Postman.
Las suites HTTP que dependen de los ejecutores PostgreSQL desechables para
Windows quedaron pendientes por plataforma. Seguridad no formó parte de esta
verificación por indicación del equipo.

## Esquema base local — 2026-12-02

D-43, 2026-12-03: `scripts/test-esquema-base.cjs` restauró una instalación nueva
sin `parentesco` y sin el archivo documental histórico D-24; validó el vínculo
libre y comparó los demás objetos con la base local. El catálogo de la base local
anterior no fue eliminado. El inventario de 75 migraciones pasó.

D-42: `scripts/test-relacion-libre-responsable.cjs` comprobó vínculo libre,
rechazo de texto vacío, auditoría y conservación de datos de catálogo anteriores
ante la migración. 077 se aplicó localmente; `scripts/test-esquema-base.cjs`
comprobó el campo en una instalación nueva y el inventario de 75 migraciones pasó.

D-40/D-41: `scripts/test-parentesco-responsable.cjs` comprobó FK al catálogo,
detalle obligatorio para «Otro», auditoría, protección del indicador en uso,
secuencia de catálogo, rechazo de etiquetas ambiguas y preservación de vínculos
históricos. 076 se aplicó localmente; la instalación nueva se restauró con la
categoría «Otro» y se comprobó contra la base local. El inventario de 74
migraciones pasó y no se detectaron restricciones sin validar en local.

D-39: `scripts/test-ocupacion-conyuge.cjs` verificó texto declarado, auditoría,
conservación de la información durante otras correcciones y rechazo de la
migración si existían referencias históricas. La 075 se aplicó localmente, el
esquema de instalación se restauró correctamente y el inventario de 73 pasó.

D-27/D-36–D-38: `scripts/test-conyuge-psicologia.cjs` comprobó ausencia de
cónyuge, unicidad, identidad compartida, discrepancias, conservación de nombre
histórico, auditoría, retención de familiares anteriores y rollback ante
dependencias. 074 se aplicó a la base local y el esquema se restauró desde cero.
La fotografía de hijas e hijos se volvió a probar y el inventario de 72
migraciones pasó; la adaptación de consumidores queda fuera de esta etapa.

D-29/D-31–D-35: `scripts/test-condicion-vida-nino.cjs` y
`scripts/test-foto-hijos-psicologia.cjs` verificaron condición de vida,
independencia del estado activo, conservación histórica, registro sin hijos,
períodos pendientes, exclusión de inactivos, totales, integridad de expediente,
auditoría y rechazo de totales históricos sin conciliar. 072 y 073 se aplicaron
conjuntamente en la base local; el esquema de instalación se restauró y comparó
con la excepción de D-24. El inventario de 71 migraciones pasó.

D-30: `node --env-file=.env scripts/test-psicologia-ninez-familia.cjs` comprobó
en PostgreSQL la madre sin padre registrado, dos padres con categorías distintas
y la configuración de permisos de la vista. La 071 fue aplicada localmente; el
esquema nuevo se restauró y comparó con la excepción de D-24. El inventario de
69 migraciones pasó.

D-28: `node --env-file=.env scripts/test-validar-genero-nino.cjs` verificó
en una reconstrucción temporal F, M, O, dato ausente, rechazo de nuevos códigos
desconocidos y conservación y corrección de un código histórico sintético. La
070 se aplicó en la base local; la instalación nueva se restauró y comparó con
la excepción histórica D-24. El inventario de 68 migraciones pasó.

D-26: `node --env-file=.env scripts/test-unificar-tipos-violencia.cjs`
reconstruyó una base temporal y verificó conservación de agresiones históricas,
rollback ante dependencias inesperadas y auditoría de la relación conservada.
La 069 se aplicó a la base local con ambas tablas vacías; el esquema base se
restauró y comparó excluyendo el archivo histórico D-24. El inventario de 67
migraciones y `git diff --check` pasaron.

D-25: `node --env-file=.env scripts/test-categorias-por-residencia.cjs`
reconstruyó una base temporal, comprobó que 068 detiene y conserva un grupo
histórico, y verificó independencia de residencias, categorías múltiples,
municipio, unicidad, FK y auditoría. Se aplicó en la base local vacía en esos
grupos; `scripts/test-esquema-base.cjs` restauró y comparó la nueva estructura
con la exclusión histórica de D-24. `pnpm run check:migrations` pasó con 66
archivos; `git diff --check` no reportó errores.

D-24: `scripts/test-esquema-base.cjs` restauró la instalación nueva sin
`archivo_revision_documental` y comparó los demás objetos y privilegios con la
base local. La tabla histórica existente se excluye intencionalmente de esa
comparación y permanece en la base local; el inventario de 65 migraciones pasó.

Después de 064, el mismo ensayo restauró el esquema actualizado, verificó
ausencia de filas y cargó los catálogos aprobados sin crear usuarios. El ensayo
`node --env-file=.env scripts/test-identidad-compartida.cjs` reconstruyó la base
histórica en un ambiente desechable y verificó doble vínculo permitido,
duplicados rechazados, homónimos sin DPI, pasaporte separado, auditoría y
rechazo de la migración ante datos históricos existentes. La captura por API y
el comportamiento de discrepancias siguen sin probarse ni adaptarse.
La reconstrucción histórica de 003–063 aprobó además 24 pruebas SQL y cuatro
integraciones. La 065 completó los tres estados confirmados en la base local;
los catálogos nuevos incluyen «Otra» en ocupación y excluyen categorías ambiguas.
La 066 y el catálogo de instalación cargaron los 193 miembros de la ONU elegidos;
se comprobó que Guatemala mantiene la misma clave en ambas bases de ensayo.
`node --env-file=.env scripts/test-bitacora-directa.cjs` verificó la 067 en una
reconstrucción desechable: rechaza entradas históricas, valida filiación al
expediente, acción y autor, y conserva la fuente del reporte. La captura de la
aplicación todavía no está adaptada a esa estructura.

`node --env-file=.env scripts/test-esquema-base.cjs` restauró el esquema
provisional en PostgreSQL 16 local, comparó su definición y privilegios con la
base local y comprobó que ninguna de sus tablas contiene filas. La prueba crea
y elimina exclusivamente su propia base temporal. La comparación normaliza una
representación equivalente de conversiones de arreglos al restaurar. Un ensayo
independiente de fixtures más migraciones detectó diferencias reales frente a la
base local; todavía no se acredita equivalencia entre ambas rutas ni preparación
para producción.
El inventario de migraciones también aprobó `pnpm run check:migrations` (65
archivos); `git diff --check` no reportó errores de formato.

## Consolidación local de base de datos — 2026-12-01

En PostgreSQL local se reconstruyó una base desechable desde los fixtures y las
44 migraciones del manifiesto (003–046): aprobaron 11 pruebas SQL y tres pruebas
de integración TypeORM. Se comprobaron separación de fichas, captura y reversión
atómica de fotografías, categorías residenciales y fuentes de reporte, incluido
el conteo exclusivo de hijas e hijos activos actuales. El ensayo elimina sólo la
base temporal que crea y se repite con `node --env-file=.env scripts/test-bd-consolidacion.cjs`.

`pnpm run check` aprobó 65 pruebas backend y 268 frontend (tres omitidas), tipos
y compilaciones. También se probaron bloqueos de limpieza ante datos o
dependencias externas y la actualización histórica hasta 024. Estos ensayos no
verifican la base compartida, la autorización productiva ni todos los reportes.

Actualización: 047 fue ensayada con las 45 migraciones, 12 pruebas SQL y tres
integraciones TypeORM, y después aplicada en `new_horizons` local. Su función
no concede ejecución a PUBLIC. La categorización conserva separados «Otro» y
«Sin dato» y no clasifica códigos no reconocidos por inferencia.

Actualización 048: reconstrucción desechable con 46 migraciones, 13 pruebas
SQL y tres integraciones TypeORM aprobadas. Se verifica que Otra sin descripción
no confirma ni se fotografía, y que la descripción válida se conserva. El primer
intento local falló y revirtió porque la secuencia de ocupaciones estaba por
detrás de IDs existentes; la migración se corrigió antes de aplicarla localmente,
se repitió el ensayo y luego se aplicó con éxito. `pnpm run check` aprobó 65
pruebas backend, 268 frontend y compilaciones; tres pruebas web omitidas.

Actualización 049: reconstrucción desechable con 47 migraciones, 14 pruebas SQL
y tres integraciones TypeORM aprobadas. Se verificó que una atención anterior
excluye al seguimiento del período como primera atención, y que una ficha sin
fotografía no aparece en el desglose demográfico. Las dos fuentes se aplicaron
en la base local; los reportes y el conteo de acciones siguen pendientes.

Actualización 050: reconstrucción desechable con 48 migraciones, 15 pruebas SQL
y tres integraciones TypeORM aprobadas. Se probaron selección por primera
atención histórica, fecha de la acción y visibilidad de acciones sin clasificar.
La fuente se aplicó a la base local; todavía depende de formulario y debe
adaptarse a la decisión posterior de permitir entradas sólo con expediente y área.

Actualización 051: reconstrucción desechable con 49 migraciones, 16 pruebas SQL
y tres integraciones TypeORM aprobadas. Una entrada directa con acción quedó
auditada y fue incluida en la fuente del reporte; se rechazaron entradas directas
sin tipo y traslados de área. Las pruebas anteriores de entradas vinculadas a
formulario siguen pasando. La migración se aplicó a la base local; la captura y
consulta en la aplicación todavía no están adaptadas a las entradas directas.
`pnpm run check` aprobó 65 pruebas backend, 272 frontend, tipos y compilaciones;
la suite web mantuvo tres pruebas omitidas.

Actualización 2026-12-02: 052 y 053 se probaron con la reconstrucción de 51
migraciones, 17 pruebas SQL y tres integraciones TypeORM; después se aplicaron
en la base local. Se contrastaron entradas directas e históricas en la vista y
ocupaciones equivalentes, ambiguas y rechazo de cadenas. La migración 024 se
ensayó en una copia restaurada de la base local y se aplicó tras respaldo privado:
archivó dos estados, retiró el catálogo y columnas de revisión; no había filas
en `documento_area`, sin verificar archivos externos.
El primer intento de restauración falló por diferencias entre clientes PostgreSQL
18 y servidor 16; se repitió con una restauración compatible, antes de aplicar.

Actualización posterior: reconstrucción desechable con 55 migraciones, 20 pruebas
SQL y tres integraciones TypeORM aprobadas. Se ensayaron creador de ficha,
nombre de padre, documentación y derivaciones directas, versiones del mismo
expediente/área y clasificación de ocupación para reportes. Las migraciones
054–057 se aplicaron exclusivamente en la base local. La identidad técnica del
ensayo no acredita autenticación ni autorización de producción.
`pnpm run check` aprobó 65 pruebas backend, 272 frontend, tipos y compilaciones;
se mantuvieron tres pruebas web omitidas. Respaldo privado local previo a 024:
`/tmp/new_horizons_local_9d01621c7fed4fca82cecdd06c0987cd.dump` (modo 0600;
directorio temporal, no constituye una política de respaldo permanente).

058: reconstrucción desechable con 56 migraciones, 21 pruebas SQL y tres
integraciones TypeORM aprobadas; aplicada localmente. Se verificó el requisito
de municipio de origen en Quetzaltenango, municipio de residencia en Guatemala,
rechazo de municipio de origen en otro departamento y residencia extranjera
incompleta. Un primer ensayo falló por una variable ambigua en la prueba; se
corrigió la prueba y se repitió antes de aplicar la migración.

059–060: reconstrucción desechable con 58 migraciones, 23 pruebas SQL y tres
integraciones TypeORM aprobadas; aplicadas localmente. Se sembró una ficha
histórica sintética con ubicación completa y fotografía: el intento sin actor
falló y revirtió; con contexto auditado se conservó sólo el municipio, el reporte
reconstruyó país y departamento y la fotografía registró auditoría. Las lecturas
de ficha y perfil obtienen los niveles superiores del catálogo. Respaldo privado
previo a 060: `/tmp/new_horizons_antes_060_bc806f53c8e24c95a04cc6919ac6cf67.dump`
(modo 0600; directorio temporal). El ensayo no acredita compatibilidad de todos
los consumidores ni autenticación productiva.

Identidades, 2026-12-02: la inspección de sólo lectura de PostgreSQL local
contó cero padres y agresores. Una integración sintética comprobó un grupo con
DPI coincidente y datos compatibles, otro contradictorio para revisión y dos
homónimos sin documento; no devuelve nombres ni identificadores. La
reconstrucción con 58 migraciones, 23 pruebas SQL y cuatro integraciones aprobó.

061: la reconstrucción desechable aprobó 59 migraciones, 24 pruebas SQL y cuatro
integraciones. Con un parentesco global histórico sintético, la migración se
detuvo y el valor permaneció; tras retirar únicamente el dato sintético, pasó y
se verificó la relación por ficha. Se aplicó a la base local, donde el campo
global no contenía registros. No se inspeccionó ni cambió la base compartida.

062–063: reconstrucción desechable con 61 migraciones, 24 pruebas SQL y cuatro
integraciones aprobadas; aplicadas en la base local. Se comprobaron coincidencias
sin conflicto, divergencias de nombre y teléfono, homónimos sin DPI, pasaporte
con número coincidente y DPI histórico sin tipo. La vista usa permisos del
invocador y no concede acceso a PUBLIC. La conciliación identifica grupos, pero
no fusiona identidades ni implementa el modelo definitivo de persona compartida.
El ensayo adicional verificó que la vista utiliza los permisos del invocador y
carece de SELECT concedido a PUBLIC. `pnpm run check` aprobó 65 pruebas backend,
272 frontend y compilaciones; tres pruebas web permanecieron omitidas.

Aviso de identificación: ficha inicial y Guardería muestran la ausencia de DPI y
documento alternativo sin bloquear el flujo. El contexto sólo expone si existe
otro documento, no su identificador; se comprueban estados de ausencia y presencia
con datos sintéticos. La integración PostgreSQL reconstruida volvió a aprobar.

## Integración local de fichas y auditoría — 2026-12-01

- Primera migración de transición `030`: conserva el reconocimiento de `id_ficha_inicial` y añade `id_ficha_atencion` a la función de auditoría. En una base local desechable se aplicaron el esquema base, `seed-local`, la ampliación y migraciones 003–030; `test/auditoria-identificadores-ficha.sql` comprobó inserciones y cambios de ambos identificadores, valores anterior/nuevo y rechazo sin actor. El fixture de violencia ahora avanza la secuencia tras insertar un ID explícito. La prueba se revierte y las bases temporales se eliminaron. No se aplicó 030 a la base local de trabajo ni a Neon.
- Actualización posterior: el usuario informó haber aplicado 030 a la base local. Una consulta de solo lectura confirmó que la función local reconoce ambos identificadores; no se comprobó el historial de ejecución ni se ejecutó una prueba de escritura en esa base. El usuario no informó una aplicación a Neon.
- Migración 031 aplicada a `new_horizons` local el 2026-12-01: se verificaron los triggers `auditoria` y `sin_borrado` y la columna `activo` en las cinco relaciones `ficha_atencion`. Una instalación sintética desde el esquema base y migraciones 003–031 aprobó `test/proteccion-relaciones-ficha.sql`: inserción, baja, reactivación, auditoría compuesta y rechazo de DELETE. También se ensayó 031 en una copia estructural sin datos de la base local. No se aplicó a Neon.
- Limpieza local autorizada por el usuario: se eliminó únicamente la sección de ensayo huérfana `ficha_inicial_seccion.id=1`, tras comprobar contenido, ausencia de ambas cabeceras e identificación exacta. El trigger `sin_borrado` se desactivó y reactivó en la misma transacción con bloqueo exclusivo; se confirmó su activación posterior. La fila se eliminó físicamente y no se guardó copia.
- Migraciones 032 y 033 aplicadas a `new_horizons` local: 032 crea una vista de transición para categorías residenciales múltiples; en PostgreSQL desechable se probaron dos categorías simultáneas, conservación de ceros en zona, ausencia de categorías vacías y lectura actualizada desde la fuente. 033 se ensayó en instalación nueva y copia estructural local; conserva clave primaria y restricción única, y rechaza retirar un índice con el mismo nombre pero columnas distintas. En la base local se retiraron exclusivamente los índices duplicados `ix_ficha_seccion_ficha` e `ix_ficha_atencion_seccion`. No se aplicaron a Neon.
- Migraciones 034 y 035 aplicadas a `new_horizons` local: se verificaron los índices de ficha inicial única y borrador de seguimiento por área, y los triggers de auditoría y no borrado de cinco relaciones. En PostgreSQL desechable con ficha histórica sintética se ejecutaron `test/consolidacion-ficha-atencion.sql`, `test/proteccion-relaciones-ficha.sql`, `test/auditoria-identificadores-ficha.sql` y `test/residencia-categorias-transicion.sql`; la prueba TypeORM `test/ficha-atencion-consolidacion.integration.cjs` verificó que el módulo inicial no lee ni modifica seguimientos. Una copia estructural local con una sección heredada sintética demostró que 034 y 035 detienen la transacción y conservan la fila sin conciliar. 035 elimina sólo tablas antiguas vacías, sin `CASCADE`; conserva las fichas de atención. La base local ya no tiene `ficha_inicial` ni `ficha_inicial_seccion`. No se aplicaron a Neon.
- Verificación general ejecutada tras adaptar los consumidores de 034: `pnpm run check` aprobado; 64 pruebas backend y 268 frontend aprobadas, 3 frontend omitidas, tipos y compilación correctos. El control de migraciones se debe repetir tras incorporar 035.
- Migraciones 036–043 aplicadas a PostgreSQL local el 2026-12-01. Una instalación sintética desde el esquema base y 003–043 aprobó nueve ensayos SQL de auditoría, fichas, relaciones, creador, gestión de expediente, nacionalidad, evolución, derivaciones y categorías residenciales. La prueba TypeORM `test/ficha-foto-confirmacion.integration.cjs` comprobó captura por identificadores de catálogo, gestación/lactancia separadas, rechazo de datos incompletos, fotografía independiente de cambios posteriores y rollback al fallar la inserción. Ensayos negativos verificaron que 038 y 040 abortan y conservan datos heredados. La instalación local no acredita despliegue ni autorización productiva.
- Migración 044 aplicada a PostgreSQL local: el ensayo conservó múltiples categorías, valores vacíos heredados y ceros iniciales; una dependencia externa sintética provocó rollback completo sin `CASCADE`. La reconstrucción 003–044 pasó nueve ensayos SQL y tres pruebas TypeORM, incluidas baja/reactivación de categorías y conservación de su fotografía tras modificar la residencia. La captura histórica se implementa para ficha inicial; el seguimiento todavía no tiene flujo equivalente.

- Evidencia comunicada por Julio: en la BD local se retiraron tres borradores y cuatro asignaciones huérfanas de prueba; se añadieron cuatro claves foráneas a `asignacion_expediente`, el creador a `ficha_atencion` y la referencia de autorización a `ficha_atencion`.
- El operador informó ejecución exitosa de triggers de auditoría y bloqueo de borrado en asignaciones, coordinaciones y autorizaciones; también de auditoría INSERT/UPDATE/DELETE en las cinco relaciones de clave compuesta de la ficha. Las últimas permiten DELETE auditado; esto debe conciliarse con la regla institucional de no borrar datos históricos antes de utilizarlas.
- Pendiente, no acreditado: pruebas reales de los triggers, transacciones, permisos, integridad y reportería; protección contra edición de fichas confirmadas sin autorización; consumo único, bloqueo concurrente, protección de cambios de estado y cobertura de todas las relaciones. Una variable de sesión de actor no demuestra identidad autenticada por sí sola.
- Pruebas previstas en PostgreSQL desechable con datos sintéticos: rechazo sin actor o motivo; auditoría anterior/nuevo y claves compuestas en inserción, modificación y borrado; rechazo de referencias inexistentes; rechazo de solicitudes pendientes/rechazadas, de otra ficha o actor, y de autorizaciones consumidas o de versión obsoleta; dos consumidores concurrentes con una sola corrección exitosa; rollback íntegro ante error; confirmación, reportes por fecha de creación y beneficiarias distintas; restauración y permisos por área.
- La base local presenta divergencia con migraciones versionadas y con el repositorio de ficha inicial; no se ha validado reconstrucción ni aplicación en Neon. El 2026-12-01 se habilitó inspección local de solo lectura: se comprobaron 93 tablas, los índices, FK y triggers informados para `ficha_atencion`, y la ausencia de filas en cabeceras, autorizaciones y asignaciones. Esta inspección no sustituye pruebas funcionales ni acredita una migración reproducible.

## Ensayo de cuentas de demostración — 2026-11-25

- Base de código: `origin/main` 88ce2a4, rama `usuarios-demo`. No se modifica código de los módulos ni DDL.
- `pnpm check`: aprobado; inventario/hash de 22 migraciones y 4 pruebas de inventario; tipos; 50 pruebas backend, 265 frontend y compilación API/web. Se conservan 3 omisiones existentes del frontend.
- `scripts/test-usuarios-demo.ps1`: PostgreSQL 18 desechable en loopback, esquema/fixtures sintéticos y las 22 migraciones 003–024 aplicadas sin errores; 9 escenarios aprobados tras retirar el generador PDF e incorporar la importación privada de claves. La creación comprueba además que no genera PDF.
- Cobertura nueva: asignación explícita de roles reales; rechazo de ID/código/área incompatibles, actor inexistente, destino incorrecto, carpeta Git y producción; rollback tras una alta parcial, incluidas auditoría y empleados; dos creaciones simultáneas sin duplicados; repetición sin reset; reconciliación de estado pendiente; rechazo de colisiones; CLI sin contraseñas en salida.
- Once cuentas con Argon2id y once altas auditadas; login, perfil, logout y revocación comprobados por HTTP real para las once. En el fixture, sólo administración tiene `crear:usuarios`: la API devuelve 403 a los otros diez perfiles y conserva su validación de datos para administración. No se incorporan estos permisos sintéticos a la aplicación ni a las migraciones.
- Roles, matriz de permisos, usuario/empleado anteriores y formularios se comparan antes/después y permanecen idénticos. No se prueba que toda autorización por área/caso esté completa.
- PDF entregado exclusivamente fuera de Git, generado de forma independiente al inicializador y revisado visualmente con Poppler. Presenta claves preparadas de once cuentas todavía no creadas en la BD compartida. Su JSON privado puede importarse con `--credenciales`; ni el PDF, ni ese JSON, ni un generador PDF forman parte del PR.
- Límite: no hay evidencia de conexión/ejecución en BD compartida. Git acredita los scripts disponibles, no las migraciones efectivamente aplicadas allí. El operador debe cotejar catálogo e historial antes de ejecutar.

Esta es la guía única para QA y evidencia de verificación. No crear reportes de
pruebas por módulo, navegador, entrega o pull request. Registrar el resumen de
una ejecución publicada en `HISTORIAL_DOCUMENTAL.md`.

## Verificación mínima

Ejecutar desde la raíz antes de una integración:

```bash
pnpm install --frozen-lockfile
pnpm run check
```

`pnpm run check` valida tipos, pruebas y compilación del backend y frontend. Si
el cambio toca persistencia, ejecutar además la prueba de integración aplicable
contra PostgreSQL local desechable y datos sintéticos. No dirigir pruebas que
escriben datos a Neon compartido ni producción.

## Qué registrar en el historial

- Comandos ejecutados y resultado real, incluidos fallos o pruebas omitidas.
- Alcance comprobado: contrato, interfaz, migración, transacción o regresión.
- Ambiente: local sintético, PostgreSQL desechable o ambiente autorizado.
- Límites no verificados: por ejemplo, navegador, despliegue, autorización o
  migración pendiente.

No adjuntar secretos, datos personales, URLs privadas, volúmenes de datos ni
logs completos al historial. Los artefactos locales ignorados por Git sirven
para depurar, pero no sustituyen una prueba reproducible versionada.

## Revisión de código

Además de las pruebas, revisar las reglas de tamaño, cohesión, comentarios,
SQL/ORM, autorización y auditoría de `docs/contexto/backend/AGENTS.md`. Un
resultado verde no aprueba por sí solo una decisión de negocio ni un despliegue.

## Revisión de entrega de Albergue y Documentos — 2026-11-18

El ensayo original pasó instalación congelada, check completo (49 pruebas backend y 257 frontend, con 3 omisiones de servidor), 72 pruebas PostgreSQL y flujos reales de guardar/confirmar/subir/recuperar PDF desde React en Legal, Social y Guardería. Las omisiones no se presentan como ejecutadas. La geometría de las fichas de esas tres áreas se revisó localmente, pero sus cambios visuales quedan fuera de esta publicación.

La publicación exige volver a verificar las dos ramas por separado y su integración conjunta. Las pruebas propias son test/albergue-arquitectura.unit.cjs y test/documentos-arquitectura.unit.cjs: ninguna exige la reconstrucción de la otra área. Se conserva el contrato de rutas y se prueba rollback, concurrencia, auditoría, integridad PDF y compatibilidad de los consumidores. La prueba documental adicional rechaza un identificador infantil ausente sin ejecutar una consulta ampliada por TypeORM.

Las pruebas se ejecutan sólo con PostgreSQL desechable en loopback y datos sintéticos; no sobre la BD compartida. No se acredita sesión productiva ni proveedor final de archivos; D-13 confirma que no se requiere aprobación de PDFs. Los datos y resultados temporales se excluyen de Git.

### Resultado final de ramas independientes

Albergue y Documentos pasaron por separado el check integrado (49 backend, 257 frontend; 3 omisiones explícitas de pruebas con servidor) y 71 pruebas PostgreSQL cada una. La combinación pasó el mismo check y 75 pruebas PostgreSQL, sin omisiones en estas suites. También se completaron los tres flujos reales de edición, confirmación, carga PDF y recuperación de bytes desde React a través de Vite/NestJS/PostgreSQL, sin sustituir respuestas.

El registro del módulo Documentos incluye explícitamente las entidades compartidas de área/formulario que utiliza; no depende de su registro por otra área. Un identificador infantil ausente se rechaza antes de construir la consulta ORM. Los dos órdenes de fusión se comprobaron sin conflictos y con un mismo árbol de código. Se verificó que el diff no modifica rutas/código de otros módulos ni archivos de database/. La base común y los cambios propios se mantienen identificables para el PR.

### Regresión de PDF sin aprobación — 2026-11-18

Se verifica que una carga válida se presenta como VIGENTE aunque su columna histórica de revisión conserve BORRADOR, sin asignar revisado_por/revisado_en. El filtro VIGENTE incluye inmediatamente el archivo, la descarga conserva sus bytes y una anulación lo excluye de vigentes y lo incluye en ANULADO. La UI no ofrece el filtro Borrador ni el contador de pendientes de revisión; el mensaje de carga no sugiere aprobación posterior. Los estados de borrador y confirmación de las fichas de área se conservan.

Resultado: 49 pruebas backend y 258 frontend aprobadas; 3 omisiones explícitas de servidor en la suite ordinaria; tipos y compilación aprobados. La suite PostgreSQL pasó 72 pruebas sin fallos. Los tres flujos reales desde React (Legal, Social y Guardería) comprobaron carga, disponibilidad inmediata y recuperación de bytes, sin indicador de aprobación pendiente.

## Depuración del legado — 2026-11-24

Base: origin/main 520e1a3. PostgreSQL 18 desechable en loopback 55591,
sin conexión a Neon ni ejecución en una base del grupo. Se aplicó el esquema
base y todos los SQL vigentes, incluida 024: 79 pruebas de arquitectura, HTTP,
Postman, PDFs, versiones concurrentes, referencias, evolución y Albergue aprobadas.
Dos escenarios adicionales dentro de esa suite verifican que 024 conserva tanto
revisión completa como ausencia de revisión, conserva catálogo/contenido/versiones
y revierte toda la transacción ante una vista externa dependiente.

Los primeros intentos identificaron desajustes del banco de pruebas tras integrar
autenticación: faltaba JWT_SECRET local, AuthProvider en tres tests de navegación
y la etiqueta vigente Área Trabajo Social. Se corrige sólo el montaje de nuestras
pruebas y el entorno desechable; no se cambia Seguridad ni el layout del equipo.
Las 45 pruebas dirigidas de Legal/Social/Guardería pasan después del ajuste.

Los SQL históricos permanecen intactos. El mapa/renombre del PR 36 es una propuesta
separada; esta depuración no modifica ese PR. main incorporó otra migración 009 de
Seguridad: coordinar su numeración con el responsable, no renombrarla como parte
de esta limpieza. No existe evidencia para borrar tablas experimentales de una
base compartida: se retiró su propuesta sin ejecutar DROP sobre esos ambientes.

Cierre de pruebas: 50 pruebas unitarias de backend y 265 de frontend aprobadas;
3 de frontend permanecen omitidas por el repositorio. Tipos del frontend y
compilaciones de API/web correctos. Las 79 comprobaciones de PostgreSQL/HTTP
finalizaron sin fallos. No se ejecutaron pruebas contra ambientes compartidos.

## Revisión final conjunta — 2026-11-24

Base final f931ee70e13789134b0ecc73ea348747c23c6ad6; entrega depuracion hacia main,
en sustitución del PR 36. Los resultados siguientes sustituyen el estado local
previo de esta misma depuración.

| Verificación | Resultado |
| --- | --- |
| pnpm check | Correcto: inventario, tipos, 50 pruebas API, 265 pruebas web y compilaciones; 3 web omitidas por la suite existente |
| TypeScript API y web con noUnusedLocals y noUnusedParameters | Sin errores |
| Integración con PostgreSQL 18 desechable | 84 aprobadas, cero fallos |
| Legal independiente y React/HTTP real | 31 aprobadas |
| Social independiente y Postman real | 30 aprobadas |
| Guardería independiente y React/HTTP real | 31 aprobadas |
| Paternidad independiente | 9 aprobadas |
| Identificadores de la agrupación retirada | Ausentes de código, herramientas, Postman y SQL vigentes; sólo se conservan identidades históricas en manifest.json |
| Inventario SQL | 22 archivos, secuencia 003–024 única, hashes verificados y orden histórico conservado |

La prueba de actualización reconstruye otra BD desechable desde los scripts
originales recuperados del commit base y verificados por hash. Crea un PDF
histórico sintético con revisión, consulta la API antes y después de 024, y exige
la misma respuesta operativa. Compara todos los registros de todos los módulos y
la auditoría, salvo los tres campos trasladados al archivo histórico. Verifica
su conservación, y compara columnas, restricciones, índices, triggers y funciones
con la instalación nueva. Otro escenario comprueba rollback ante una vista externa
dependiente. No se ejecuta CASCADE en 024 ni se modifica una base compartida.

Los escenarios se ejecutan con la misma configuración de archivo SQL del instalador,
para no confundir diferencias CRLF/LF de stdin con cambios en cuerpos de funciones.
Se mantienen excepciones de formato acotadas en .gitattributes para preservar los
bytes SQL y el formato histórico de los archivos modificados. La lista de hashes
incluye el comentario de cabecera normalizado y su identidad anterior.

Límite: estas pruebas no acreditan el estado de Neon/producción ni protegen
consumidores externos no presentes en el repositorio. El responsable debe cotejar
su historial y respaldar antes de aplicar 024. No se promete disponibilidad
productiva de permisos/almacenamiento pendientes ni se fusiona automáticamente.

## Verificación local de catálogos iniciales — 2026-12-03

Se restauró el esquema consolidado en una base PostgreSQL local desechable y se
ejecutaron los catálogos iniciales. La prueba comprobó cinco áreas, nueve tipos
de formulario y la correspondencia de cada tipo con su área; además verificó
la equivalencia estructural con la base local, con las exclusiones históricas
documentadas, y la carga de los demás catálogos sin cuentas de usuario.
Comando: `node --env-file=.env scripts/test-esquema-base.cjs`.

## Documentos y derivaciones — 2026-12-03

En una base local desechable se reprodujeron las migraciones anteriores y se
comprobó que 078 y 079 rechazan registros históricos vinculados a fichas hasta
su conciliación. Con datos sintéticos se validaron origen directo, auditoría,
inmutabilidad del origen y cadena de versiones; una firma del mismo expediente
y área se acepta y otra de área distinta se rechaza. Después se aplicaron ambas
migraciones juntas en la base local, con respaldo previo, y se restauró y comparó
el esquema consolidado. Comandos: `node --env-file=.env
scripts/test-documentos-expediente-area.cjs`, `node --env-file=.env
scripts/test-esquema-base.cjs` y `node --test test/migraciones-inventario.unit.cjs`.

## Ficha más reciente en reportes — 2026-12-03

La migración 083 se ensayó en PostgreSQL desechable con fichas iniciales y de
seguimiento confirmadas, borrador, límites del período y una modificación
posterior de una ficha anterior. Se verificaron selección general y por tipo,
gestación y conservación de la primera atención histórica. Tras el respaldo se
aplicó a la base local y se comprobó la reconstrucción del esquema consolidado.
Comandos: `node --env-file=.env scripts/test-reporteria-ficha-reciente.cjs`,
`node --env-file=.env scripts/test-esquema-base.cjs` y
`node --test test/migraciones-inventario.unit.cjs`.

## Normalización de detalles e identidades — 2026-12-03

Las pruebas PostgreSQL en bases desechables verificaron los nueve tipos de
formulario sin duplicar el tipo en sus detalles; identidad histórica separada;
fotografía y sincronización de agresores al confirmar, incluidas capturas fuera
de orden y colisiones de DPI; coexistencia de documentos con prioridad del DPI;
secciones narrativas y clasificación «Otro»; e identidad de responsables de
Guardería en ambos órdenes de registro y en dos escrituras concurrentes.
Las migraciones con datos históricos no conciliados se detuvieron sin descartarlos.
Ensayos: `scripts/test-tipo-detalle-normalizado.cjs`,
`scripts/test-identidad-historica-area.cjs`, `scripts/test-fotografia-agresor.cjs`,
`scripts/test-documentos-identificacion.cjs` y
`scripts/test-identidad-responsable-guarderia.cjs`, con `node --env-file=.env`.

La 093 se ensayó con `node --env-file=.env scripts/test-estudia-actualmente.cjs`:
se verificaron sí, no y sin dato, la ausencia del catálogo y la detención ante
valores históricos por conciliar. Se aplicó localmente tras respaldo.
La 094 se ensayó con `node --env-file=.env scripts/test-estado-albergue-derivado.cjs`:
se verificaron ingreso, salida, retorno y egreso, y la detención ante estados
históricos por conciliar. Se aplicó localmente tras respaldo.
La restauración y comparación final del esquema consolidado pasó con
`node --env-file=.env scripts/test-esquema-base.cjs`; el inventario de
migraciones pasó con `node --test test/migraciones-inventario.unit.cjs`.

## Normalización y autorización de fichas — 2026-12-03

En bases PostgreSQL desechables se verificaron formularios existentes y nuevos,
firma por área derivada y rechazo de cambio de área; auditoría de Albergue y
reversión de escrituras sin actor; campos demográficos de borrador y protección
de JSON histórico; y autorizaciones por solicitante, coordinación, 24 horas,
revocación, vencimiento y protección de detalles. También se probaron múltiples
descripciones «Otra», inactivación auditada, fotografía de discapacidad y
clasificación de los demás campos trasladados. Ensayos: `scripts/test-formulario-area-normalizada.cjs`,
`scripts/test-auditoria-albergue-transaccional.cjs`,
`scripts/test-otros-demograficos-estructurados.cjs`,
`scripts/test-autorizacion-fichas-confirmadas.cjs`,
`scripts/test-otras-agresiones-discapacidad.cjs` y
`scripts/test-otros-restantes-fuera-json.cjs`, con `node --env-file=.env`.
También se verificó que una revocación concurrente espere una corrección en
curso y bloquee las siguientes. Estas pruebas no acreditan autenticación ni
privilegios de producción.

## Acompañante y período de gracia — 2026-12-03

En PostgreSQL local desechable se comprobó el catálogo, vínculo de identidad,
aviso de DPI ausente, conservación de información histórica y rechazo de datos
contradictorios. Se ensayaron confirmación sin acompañante antes de los 18,
requisito de nombre y parentesco si existe, «Otro» con descripción, selección
durante el año de gracia, clasificación al cumplir 19 y fecha de nacimiento
ausente. Comando: `node --env-file=.env scripts/test-acompanante-ficha-inicial.cjs`.
El aviso general de la pantalla se verificó con `pnpm --dir frontend exec vitest
run --config vite.config.ts src/modules/admission/pages/StartAdmissionPage.test.tsx`
y los tipos y compilación con `pnpm --dir frontend typecheck` y `pnpm --dir
frontend build`. La integración web con las
nuevas columnas y vistas aún no está terminada.

## Integridad de Albergue — 2026-12-03

Se ensayaron 080–082 en bases locales desechables: se rechazaron eventos con
movimientos de otra estancia y movimientos sin persona asignada, con dos
asignaciones o con nombre externo vacío. Se aceptaron personas internas y
externas. Los datos históricos incompatibles detienen las migraciones para
conciliación. Se respaldó y actualizó la base local y se comprobó la restauración
del esquema consolidado y sus seis áreas. Comandos: `node --env-file=.env
scripts/test-coherencia-albergue.cjs`, `node --env-file=.env
scripts/test-asignacion-albergue.cjs`, `node --env-file=.env
scripts/test-esquema-base.cjs` y `node --test test/migraciones-inventario.unit.cjs`.

## Antecedentes de ficha y esquema local — 2026-12-03

104 y 105 se ensayaron en bases temporales con datos sintéticos y se aplicaron por separado a la base local con respaldo previo. Se verificaron protección de JSON histórico, detalles de agresión, apoyo incompleto, fechas, límite de un apoyo, autorización posterior a confirmación y conservación de narrativas. El esquema consolidado se restauró en una base temporal y coincidió con la base local salvo las dos tablas históricas excluidas; los catálogos cargaron sin usuarios. La validación exhaustiva de campos de reportería, privilegios de producción y adaptación del backend siguen pendientes.

106 se ensayó con claves estructuradas representativas de las nueve secciones,
un relato permitido y un JSON histórico que detiene la migración; después se
aplicó con respaldo a la base local. La restauración del esquema consolidado
volvió a coincidir con la base local, salvo las dos tablas históricas excluidas.
107 se probó con municipios de Quetzaltenango y de otro departamento, y con
fotografías incompletas en borrador que se completan antes de confirmar. Se
aplicó con respaldo local y se verificó nuevamente el esquema consolidado.
108 se probó frente a sus nueve claves, una narrativa y datos históricos sin
conciliar; se aplicó con respaldo local y se restauró el esquema consolidado.
109–112 se probaron en bases temporales con claves históricas sin conciliar,
nombre de entrevistadora desde la cuenta, fotografía inicial y de seguimiento,
copia idempotente desde la ficha más reciente, contactos y horario nocturno, y
actualización vigente sin reemplazar datos por los de una ficha anterior. Se
aplicaron en la base local con respaldos previos.
118 se verificó con las seis narrativas permitidas, claves desconocidas y un
contenido histórico sin conciliar; se aplicó a la base local con respaldo.
113 se probó para referencias internas, externas, varios destinos libres,
«Ninguna», sin respuesta, cambios de catálogo y datos JSON históricos; se
aplicó en la base local con respaldo previo.
114 y 115 se probaron con identidad histórica, origen y residencia, descripciones
«Otra» y protección de categorías usadas. Se validó también la confirmación y
copia de seguimiento con todas las migraciones hasta 115, además de restaurar
el esquema consolidado con catálogos. Ambas se aplicaron con respaldos locales.
116 y 117 se probaron con la estructura completa, cambios de nombre de categoría,
inicialización repetida de seguimiento y copia de sus detalles activos. Se
aplicaron en la base local con respaldos previos.

## Evolución directa — 2026-12-04

La refactorización se verificó con `pnpm run build:api`, `pnpm --dir frontend
run typecheck`, `pnpm run build:web`, la prueba unitaria de
`EvolucionService` (3 casos) y la prueba frontend de Formularios (23 casos).
También se validaron los 15 métodos y rutas contra el fixture contractual, los
JSON de OpenAPI y Postman y `git diff --check`.

`node --env-file=.env scripts/test-bitacora-directa.cjs` restauró una base
PostgreSQL desechable y aprobó el flujo directo sin formulario: derivación de
expediente y área, vínculo opcional de niñez, catálogo de acción, autoría,
corrección con versión y revisión auditada. El ensayo no escribió en una base
compartida ni acredita todavía la autorización productiva pendiente en D-02.

## Auditoría reproducible de migraciones 028–119 — 2026-12-04

- Se generó `database/migrations/auditoria.json` desde el manifiesto y los SQL,
  sin ejecutar ni modificar migraciones.
- La prueba unitaria verifica cobertura consecutiva de 92 archivos, clasificación
  no vacía, ciclos de renombre/retiro conocidos y reproducibilidad exacta del JSON.
- Se comprobó el inventario criptográfico existente y que el artefacto no quede
  desactualizado mediante `node scripts/auditar-migraciones.cjs --check`.

## Compactación de migraciones 028–119 — 2026-12-05

- Las 92 migraciones fueron agrupadas en siete archivos 028–034 y el manifiesto
  quedó con 32 migraciones activas y 92 componentes históricos verificables.
- Una base PostgreSQL local desechable aplicó fixtures, 003–027 y los siete
  consolidados; terminó correctamente con 90 tablas en el escenario de ensayo.
- Las pruebas unitarias verifican numeración, hashes, auditoría reproducible,
  equivalencia de grupos históricos completos y rechazo de grupos parciales.
- Los runners de conciliación histórica resuelven sus componentes desde los
  consolidados mediante archivos temporales de prueba; no conservan referencias
  a rutas retiradas ni crean otra serie desplegable.
- `pnpm run check` aprobó inventario, 87 pruebas backend, 273 frontend,
  comprobación de tipos y compilaciones API/web. El runner integral 003–034 y el
  ensayo del consolidado administrativo aprobaron además en PostgreSQL local
  desechable.

## Depuración de `test/` y fixtures — 2026-12-05

- Se retiraron 25 pruebas sin consumidor activo y
  `test/fixtures/geografia-antes-060.sql`; correspondían a transiciones
  históricas sustituidas o a runners eliminados durante la consolidación.
- `persona4-demo.sql` se renombró como
  `identificacion-beneficiaria-demo-local.sql` y se actualizó su único
  consumidor para expresar que prepara identificación sintética, no un área.
- Se conservaron seis controles vigentes que estaban desconectados: auditoría
  de migraciones, arquitectura de Albergue y Documentos, y contratos Postman de
  Guardería, Legal y Social. Ahora forman parte de `pnpm run check`.
- El inventario quedó en 85 archivos: 60 SQL, 22 CJS, dos PDF y un JSON. No
  quedan archivos de `test/` o `test/fixtures/` sin consumidor activo por nombre.
- `pnpm run check` aprobó 2 controles de migraciones, 5 de arquitectura/contrato,
  87 pruebas backend, 273 frontend, tipos y compilaciones API/web.

## Identidad compartida de padres — 2026-12-05

- El mapeo ORM de Guardería dejó de consultar `nombre`, `cui`, `telefono` y
  `direccion` en `padre_nino`; el vínculo usa `persona_id` y los datos personales
  se obtienen de `persona_relacionada`.
- El contrato conserva su respuesta plana, exige el nombre confirmado en D-11,
  reutiliza DPI/CUI exactos y rechaza discrepancias o vínculos duplicados.
- La prueba PostgreSQL de paternidad fue actualizada para identidad compartida,
  homónimos sin documento, tipos documentales distintos, auditoría, versión y
  rollback. Su runner requiere PostgreSQL 18 y PowerShell en el ambiente de QA.
- La comparación de cuatro entidades y 36 columnas contra PostgreSQL local no
  encontró columnas faltantes. Compilación API, 87 pruebas Jest y cinco controles
  de arquitectura/contrato aprobaron.

## Contrato normalizado de Ficha Inicial — 2026-12-05

- La prueba transaccional local creó datos sintéticos, recorrió las ocho páginas,
  insertó las quince secciones vigentes, reconstruyó el DTO y confirmó la ficha.
  Comprobó país emisor, agresor, violencia, riesgo, discapacidad, referencia,
  apoyo previo y fotografía demográfica; finalizó con `ROLLBACK`.
- `pnpm exec tsc --noEmit`, `pnpm run typecheck:web`, 87 pruebas Jest y las 14
  pruebas focalizadas de configuración y asistente de admisión aprobaron.
- La verificación no escribió en un ambiente compartido ni conservó personas,
  fichas, documentos o usuarios sintéticos.
