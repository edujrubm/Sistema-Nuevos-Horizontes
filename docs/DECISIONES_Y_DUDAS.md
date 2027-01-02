# Decisiones y dudas del proyecto

## D-02 — Descarga documental confirmada — 2026-12-08

Responsable: usuario responsable del proyecto, instrucción explícita en el chat.
Todos los usuarios pueden descargar lo respectivo a su área; solo Dirección puede descargar de todas las áreas. La descarga sigue siendo una capacidad independiente de consultar, imprimir y exportar. Esta resolución no crea facultades de carga, anulación ni gestión documental y no elimina los controles de caso, asignación y vigencia. Las cuentas sin ámbito de área no reciben alcance global por esta decisión. Estado: confirmada; integración y despliegue pendientes de verificación.

Este es el registro único para decisiones de producto, datos, seguridad y
operación. Una decisión **confirmada** describe lo acordado; una decisión
**implementada pendiente de despliegue** no se debe presentar como activa hasta
verificar el ambiente destino. Los agentes de IA no resuelven una entrada
pendiente: deben elevar su pregunta al equipo responsable.

## Decisiones confirmadas

### Usuarios ficticios para presentación — 2026-11-25

- Responsable: Eduardo, petición explícita en el chat: preparar y comprobar las once cuentas propuestas; abrir PR si las pruebas resultan correctas.
- Alcance: inicializador manual de cuentas `demo.*`, con empleados ficticios propios. Asignar únicamente roles y áreas existentes elegidos por el operador; no crear ni modificar catálogos, permisos, autenticación, tablas ni migraciones.
- Secretos: contraseñas aleatorias con Argon2id y JSON privado fuera de cualquier repositorio. Por corrección explícita de Eduardo, el PR sólo incorpora el inicializador, sus pruebas e instrucciones; no genera PDF. El PDF se entrega fuera de Git, con un JSON privado importable mediante `--credenciales` para conservar exactamente esas claves. Una repetición conserva usuarios y contraseñas y exige la carpeta original.
- Ambiente: ensayo desechable con todas las migraciones. La BD compartida no se ha conectado ni modificado; la ejecución real depende del encargado y de verificar sus roles y migraciones.
- Límite: el catálogo de permisos asignados no acredita autorización integral por área/caso; las limitaciones de Seguridad siguen vigentes. Las cuentas no resuelven D-02.
- Archivos: `scripts/usuarios-demo.cjs`, auxiliares en `scripts/usuarios-demo/`, ensayo `test/usuarios-demo.integration.cjs` y guía operativa en `GUIA_TECNICA.md`.

### Catálogo y correo de capacitación — 2026-12-07

- Estado: confirmado por el usuario responsable del proyecto para la base aislada de capacitación.
- Roles: se autoriza cargar los códigos utilizados por el lote privado de 33 cuentas y el Digitalizador de Albergue exigido por la regla general: 22 roles, cuatro generales y dieciocho vinculados a las seis áreas existentes.
- Correo: la dirección incluida para la cuenta administrativa fue aprobada exclusivamente para probar recuperación de contraseña. No se generaliza a otras cuentas ni se publica como dato sintético. Por instrucción posterior, el lote conserva `correo_verificado_en = NULL`; por tanto, la prueba debe completar primero la verificación de correo y después la recuperación.
- Datos sintéticos: la semilla de dominio no contiene cuentas, contraseñas, correos, CUI ni documentos de identidad; exige una cuenta activa como actor de auditoría y crea únicamente perfiles, expedientes y fichas iniciales en borrador.
- Matriz aprobada: 25 acciones, 44 recursos y 210 capacidades estáticas reflejan las operaciones y límites entregados para Dirección, Administración, coordinaciones, profesionales, Albergue, Secretaría, Guardería y Digitalización. Consultar, imprimir, descargar y exportar se mantienen independientes.
- Límite: no existe todavía una cuenta administradora. La matriz estática no sustituye ámbito, caso, autoría, referencia, vigencia, estado ni autorización personal de corrección; esos controles siguen siendo obligatorios en el backend.

| Tema | Decisión | Evidencia principal |
| --- | --- | --- |
| Estructura | Monorepo con backend NestJS en `src/` y frontend React/Vite en `frontend/`. | `package.json`, `frontend/package.json` |
| Persistencia | PostgreSQL es la fuente de verdad. Se usa TypeORM y SQL parametrizado cuando la operación compleja lo exige. | `ormconfig.ts`, repositorios y `GUIA_TECNICA.md` |
| API | Prefijo público `/api/v1` y contrato uniforme de errores. | `src/main.ts`, `CONTRATO_ERRORES_API.md` |
| Precisión de identificadores | Los identificadores de BD se tratan como cadenas en el borde API para no perder precisión de `bigint` en JavaScript. | Repositorios compartidos de formularios |
| Datos históricos | No se resuelven flujos mediante borrado físico de cabeceras, detalles o auditoría. | Migraciones y módulos de auditoría |
| Calidad local | El control integrado es `pnpm run check`; las migraciones no se aplican automáticamente al iniciar la API. | `package.json`, `database/migrations/README.md` |

## Dudas abiertas

### D-24 — Consulta de fichas confirmadas por Coordinación de área

- Estado: confirmada por el usuario responsable del proyecto el 2026-12-08 e implementada localmente. Despliegue pendiente.
- Resolución: Coordinación puede consultar todas las fichas confirmadas del área de su rol vigente, incluidas las de otras cuentas y las de expedientes sin asignación personal a la coordinación. Aplica a todas las áreas que registran fichas. La consulta se limita al área del tipo persistido y se aplica al listado y al detalle. Las operaciones sobre borradores, los datos independientes de niñez y la corrección siguen sus políticas propias.
- Implementación: se reutiliza `consultar:fichas_area` y se actualiza su asignación en la semilla 003. El selector de Guardería devuelve `puedeInscribir` para conservar la separación entre historial y captura. El cliente pagina la consulta en Medicina y Psicología sin exigir el catálogo de captura. Archivos principales: `FormularioSharedRepository`, `GuarderiaRepository`, `GuarderiaController`, páginas de las tres áreas y pruebas de Admisión, B.1 y Medicina.

### D-23 — Opciones del período de agresión

- Estado: confirmada; implementación local pendiente de despliegue.
- Responsable: usuario responsable del proyecto, respuesta explícita del 2026-12-08.
- Contexto: `duracion_agresion` existe, pero la instalación limpia no carga opciones.
- Resolución: se confirman «Varios días», «Varios meses», «Varios años» y «Otro». La selección se resuelve por catálogo; Otro utiliza `detalle_otra_duracion_agresion` sin guardar estos datos en JSONB. La 057 carga únicamente opciones ausentes; no elimina ni reclasifica registros existentes.
- Archivos: `057_catalogo_duracion_agresion.sql`, manifiesto y prueba de Admisión en PostgreSQL desechable. No se autoriza en esta entrega su aplicación a un ambiente compartido.

### D-22 — Narrativas canónicas y seguimiento de Ficha Inicial

- Estado: confirmada; implementación local pendiente de despliegue.
- Responsable: usuario responsable del proyecto; respuesta explícita del 2026-12-08.
- Resolución: «Historia del último episodio» es la narrativa de análisis de riesgo; «Plan de seguridad inmediato» es plan de seguridad; «Evaluación del estado actual» es entrevista inicial. Los nombres anteriores no representan textos adicionales. El usuario añade «y un texto de seguimiento» y confirma que se guarda en el JSONB narrativo de secciones (tabla vigente `ficha_atencion_seccion`, antes `ficha_inicial_seccion`). No genera una entrada evolutiva. El nombre de quien entrevista se consulta desde la cuenta creadora, conforme a la vista existente.
- Implementación autorizada: alias de compatibilidad para episodio/evaluación, rechazo de textos contradictorios para una misma narrativa y nueva migración 056 para admitir `seguimiento.detalle` en la sección narrativa. No se modifican migraciones aplicadas ni se despliega a la base compartida.
- Archivos: `narrativas-ficha.ts`, repositorios de Ficha Inicial, `056_seguimiento_narrativo_inicial.sql`, manifiesto y pruebas de Admisión.

### D-21 — Categorías residenciales separadas

- Estado: confirmada; implementación local pendiente de integración cliente.
- Responsable de decidir: usuario responsable del proyecto.
- Fecha de registro: 2026-12-08.
- Contexto: el contrato anterior combinaba colonia/barrio y asentamiento/zona, aunque la persistencia los distingue.
- Resolución: respuesta explícita del usuario «Sí, cuatro campos separados». El contrato backend utiliza `colonia`, `barrioPopular`, `asentamiento` y `zona`, sin asignar por inferencia los campos combinados. Se conservan las otras categorías aprobadas y la fotografía de cada ficha. Archivos: `identificacion-categorias.repository.ts`, entidad de fotografía/categorías, integración y prueba de Admisión.

### D-20 — Semanas de gestación en Ficha Inicial

- Estado: confirmada; implementación local parcial.
- Responsable de decidir: equipo de atención y responsable del proyecto.
- Fecha de registro: 2026-12-08.
- Contexto: el contrato de Admisión presenta `tiempoGestacionSemanas`; el esquema consolidado revisado registra gestación y lactancia, pero no incluye una columna equivalente para semanas, y las secciones JSON admiten únicamente narrativas concretas.
- Decisión requerida: confirmar si se debe capturar el dato y su ubicación estructurada, rango y tratamiento cuando no se conoce.
- Opciones consideradas: aprobar una estructura y validación nuevas; o retirar el campo de la captura actual. No se infiere un rango ni se descarta el dato silenciosamente.
- Impacto: contrato, migración, guardado, reapertura, reportes y pruebas. La persistencia de semanas queda bloqueada.
- Evidencia: `frontend/src/modules/admission/config/admission-pages.ts` y migraciones 038 y 043.
- Pregunta para el equipo: ¿debe registrarse el número de semanas, dónde y con qué rango y opcionalidad?
- Resolución (2026-12-08; responsable: usuario responsable del proyecto): no se capturan semanas de gestación en Ficha Inicial. El backend rechaza el campo en solicitudes nuevas sin guardarlo; no se modifica Psicología ni se borran datos históricos. Archivos: `src/modules/ficha-inicial/ficha-inicial.service.ts` y sus pruebas. La interfaz de Admisión queda pendiente de coordinación fuera del alcance backend.

### D-19 — Fechas del apoyo previo en Ficha Inicial

- Estado: confirmada; implementación local pendiente de despliegue.
- Responsable de decidir: equipo de atención y usuario responsable del proyecto.
- Fecha de registro: 2026-12-08.
- Contexto: el contrato de apoyo previo expone una fecha, mientras la migración 043 exige fecha de inicio y fecha de fin cuando se confirma una ficha con apoyo previo.
- Decisión requerida: definir cómo se capturan o interpretan ambas fechas sin inventar información.
- Opciones consideradas: capturar inicio y fin independientes; o establecer explícitamente que la fecha única representa ambas. Mantener el borrador incompleto hasta que se conozcan las fechas es otra opción.
- Impacto: contrato, persistencia, validación de confirmación y tratamiento de datos históricos; la parte dependiente permanece bloqueada.
- Evidencia: `database/migrations/043_ficha_estructurada_consolidada.sql` (`apoyo_previo_ficha` y `validar_apoyo_previo_confirmado`); contrato de Admisión.
- Pregunta para el equipo: ¿se registran dos fechas independientes, o la fecha actual representa inicio y fin? ¿Qué ocurre si se desconoce alguna?
- Resolución (2026-12-08; responsable: usuario responsable del proyecto): el apoyo previo tiene una sola fecha. La aplicación la conserva en `fecha_inicio` como columna técnica histórica; no inventa ni modifica una fecha de fin. La 055 adapta la validación y conserva `fecha_fin` histórica. Archivos: migración 055, manifiesto, repositorio de datos estructurados y pruebas asociadas.

### D-18 — Ejecución de la semilla sintética con documentos

- Estado: confirmada y ejecutada en la base de pruebas el 2026-12-07; ver HISTORIAL_DOCUMENTAL.md.
- Responsable de decidir: usuario responsable del proyecto.
- Fecha de registro: 2026-12-07.
- Contexto: el usuario solicita aplicar 001_persona1_datos_sinteticos.sql. La base configurada es nuevos_horizontes_refactor_pruebas_20261207 y no contiene los perfiles/fichas de esa semilla. La cuenta configurada como actor no existe activa. La versión actual del SQL crea cinco DPI ficticios, aunque el acuerdo anterior de capacitación describía perfiles sin documentos de identidad.
- Decisión requerida: identificar una cuenta activa que asuma la auditoría de la carga y autorizar expresamente la versión con DPI ficticios o solicitar su exclusión.
- Opciones consideradas: ejecutar la semilla actual con documentos ficticios y actor indicado; o adaptar su alcance a perfiles sin documentos antes de ejecutarla. No crear ni suplantar cuentas para resolver el actor.
- Impacto: carga de cinco perfiles, expedientes, borradores, documentos y fotografías; auditoría de la operación.
- Evidencia: database/seeds/001_persona1_datos_sinteticos.sql; consulta de solo lectura del 2026-12-07, sin escrituras.
- Pregunta para el equipo: ¿qué cuenta activa debe ser el actor y se autoriza esta versión con cinco DPI ficticios?
- Resolución (2026-12-07; responsable: usuario responsable del proyecto): autoriza expresamente la semilla actual con sus DPI ficticios e informa haber activado un usuario auditor. La configuración actual identifica a `manuel_dominguez`; verificar su estado activo antes de la carga. Se autoriza únicamente la semilla 001 en `nuevos_horizontes_refactor_pruebas_20261207`, sin crear cuentas ni aplicar migraciones adicionales. Evidencia de ejecución en `HISTORIAL_DOCUMENTAL.md`.

### D-17 — Campos múltiples y documento usado en Admisión

- Estado: confirmada; implementación local y despliegue pendientes de verificación.
- Responsable de decidir: usuario responsable del proyecto y equipo de atención.
- Fecha de registro: 2026-12-07.
- Contexto: el bloque A pide limitar campos múltiples sin enumerarlos. La migración 042 admite varios documentos del mismo tipo por beneficiaria; el contrato heredado expone un solo CUI y no recibe el ID del documento que se corrige.
- Decisión requerida: identificar los campos de selección única y definir cómo se selecciona el documento de una atención o corrección cuando hay varios DPI/CUI.
- Opciones consideradas: corregir el documento identificado conservando auditoría; o añadir otro documento y seleccionar explícitamente el usado en la atención. No elegir por orden de ID o fecha sin acuerdo.
- Impacto: DTO de identificación/corrección, lectura del perfil, fotografía de la atención y validación de selecciones múltiples. La corrección ambigua debe permanecer sin implementar hasta resolver su contrato.
- Evidencia: bloque A de PLANES_TECNICOS.md, tabla documento_identificacion_beneficiaria y fotografía de 042_integridad_historia_consolidada.sql.
- Pregunta para el equipo: ¿qué campos admiten exactamente una selección y cómo identifica el cliente el documento usado o corregido cuando existe más de uno del mismo tipo?
- Resolución: ver las respuestas confirmadas y la unicidad final registradas a continuación.

- Resolución parcial (2026-12-07; responsable: usuario responsable del proyecto, respuesta explícita en este chat): todos los campos con catálogo admiten una sola selección actual, incluidos etnia y tipo de violencia. Conservar infraestructura e historia. Se prioriza el DPI, permitiendo registrar mediante pasaporte. La respuesta no define aún cómo identificar una corrección cuando existen varios documentos del mismo tipo. Archivos modificados: `src/modules/ficha-inicial/ficha-inicial.service.ts` y repositorios de Beneficiarias. Estado: parcialmente confirmada.

- Resolución final de unicidad (2026-12-07; responsable: usuario responsable del proyecto): cada beneficiaria puede tener como máximo un documento DPI/CUI. Una corrección actualiza ese registro con auditoría; no agrega un segundo DPI. Se conserva la prioridad del DPI frente al pasaporte y el registro mediante pasaporte. No se establece aquí una regla nueva de unicidad global entre personas ni límites de cantidad para pasaportes. La migración 054 agrega unicidad parcial por beneficiaria y detiene su aplicación si encuentra duplicados, sin eliminar ni elegir documentos históricos. Archivos: `database/migrations/054_dpi_unico_beneficiaria.sql`, manifiesto y repositorio/pruebas de identificación.

### D-16 — Unicidad y descarte de la Ficha Inicial

- Estado: implementada en base de datos para el descarte por la creadora; despliegue e integración pendientes.
- Responsable de decidir: usuario responsable del proyecto y equipo de atención.
- Fecha de registro: 2026-12-07.
- Contexto: se autorizó descartar borradores propios y se indicó que pueden acumularse varios. El índice `ux_ficha_atencion_inicial_expediente` solo admite una ficha inicial por expediente incluso después del descarte.
- Decisión requerida: definir cómo continúa la atención cuando el único borrador inicial ha sido descartado, conservando su historial.
- Opciones consideradas: permitir restaurar el borrador descartado mediante un flujo auditado; o conservarlo y permitir una nueva ficha sin considerar la descartada como vigente. Ambas opciones requieren decisión sobre su transición y autorización.
- Impacto: índices, concurrencia, autorización, descarte y eventual conciliación de registros históricos.
- Evidencia: `database/migrations/038_ficha_atencion_consolidada.sql`, índice `ux_ficha_atencion_inicial_expediente`.
- Resolución (2026-12-07; responsable: usuario responsable del proyecto): cada beneficiaria tiene como máximo una Ficha Inicial vigente y un solo borrador. El descarte elimina físicamente de inmediato el borrador y la información propia de la beneficiaria; no debe existir beneficiaria sin Ficha Inicial ni recibir atención sin ella. Conservar en auditoría fecha de creación, fecha de eliminación, creadora y nombre de la beneficiaria; retirar el contenido del borrador de auditorías anteriores. Esta resolución sustituye la indicación previa de conservar persona y expediente. Fichas confirmadas y otros registros siguen protegidos. Implementación: `database/migrations/046_descarte_ficha_inicial.sql`. La autorización del proceso automático se integrará con el servicio correspondiente.

### D-01 — Estado de migraciones por ambiente

- Estado: confirmada.
- Responsable de decidir: Julio Tzicap, por instrucción explícita del equipo.
- Fecha de resolución: 2026-11-26.
- Contexto: Git conserva los scripts, pero no acredita qué se ejecutó realmente en cada base remota ni el resultado de su aplicación.
- Resolución: cualquier integrante del equipo puede aplicar una migración aprobada a Neon; no se reserva esta operación a una sola persona. Cada aplicación a Neon debe quedar registrada de inmediato en `docs/HISTORIAL_DOCUMENTAL.md`, que será la bitácora canónica de despliegues de migración.
- Auditoría obligatoria por aplicación: responsable, fecha y hora en `America/Guatemala`, ambiente y proyecto Neon identificables, rama o commit de origen, archivo y SHA-256 del manifiesto, respaldo o referencia verificable, ventana de intervención, resultado, verificación posterior de tablas/funciones/triggers/índices/catálogos afectados y cualquier incidencia o reversión. No incluir secretos, URLs con credenciales ni datos personales.
- Control previo: ejecutar `node scripts/verificar-migraciones.cjs`, comparar el registro real del ambiente con `database/migrations/manifest.json`, verificar que el SQL no se hubiera aplicado con un nombre histórico equivalente y revisar los prerrequisitos u objetos que cambie. Una diferencia se investiga antes de ejecutar; no se reaplican scripts ni se editan migraciones históricas.
- Control posterior: registrar solamente la migración ejecutada y el resultado observado; una ejecución con error también se documenta. La evidencia no sustituye la inspección del esquema ni autoriza cambios automáticos adicionales.
- Impacto: permite operación distribuida con trazabilidad verificable y evita diferencias silenciosas de PostgreSQL entre código y Neon.
- Evidencia: `database/migrations/README.md`, `database/migrations/manifest.json`, `docs/HISTORIAL_DOCUMENTAL.md` y `scripts/verificar-migraciones.cjs`.

### D-02 — Identidad, sesión y autorización

- Estado: parcialmente confirmada; proveedor, MFA y bootstrap inicial continúan pendientes.
- Decisión requerida: proveedor de autenticación, ciclo de sesión, MFA, recuperación, identidad auditada y permisos por rol/área/caso.
- Impacto: las identidades técnicas locales no pueden convertirse en una solución de producción sin este acuerdo.
- Resolución parcial (2026-12-07, responsable: usuario responsable del proyecto): queda aprobada la matriz detallada de roles, operaciones y límites, junto con las reglas transversales de rol principal, asignaciones adicionales auditadas, autoría, referencias, perfil compartido, separación entre consultar/imprimir/descargar/exportar, documentos por área y prohibición de borrado físico.
- Implementación de catálogo: 22 roles técnicos, 25 acciones, 44 recursos y 210 capacidades. El backend debe verificar además ámbito, caso propio o asignado, referencia, autoría, estado, vigencia y autorización personal; una capacidad estática no concede acceso automático a otro caso o área.
- Pendiente: mecanismo autorizado para crear el primer administrador auditado, proveedor y entrega de segundo factor, modo de verificar el correo de recuperación y revisión de cobertura dinámica ruta por ruta.
- Resolución parcial (2026-12-28; responsable: usuario responsable del proyecto). Debido a que el sistema no detecta inactividad, el token de acceso y la sesión persistida vencen a las 24 horas del inicio de sesión. La actividad no extiende ese límite; la renovación de token no puede exceder el vencimiento absoluto. Esto no implementa cierre por inactividad. Los tokens y sesiones existentes no se extienden retroactivamente. Implementado en `src/modules/seguridad/session-policy.ts`, `src/modules/seguridad/seguridad.module.ts` y `src/modules/seguridad/seguridad.service.ts`; documentación y QA actualizados en `src/modules/seguridad/README.md`, `docs/PLANES_TECNICOS.md` y `docs/VERIFICACION_CALIDAD.md`. Pendiente validar en QA desplegado.

- Actualización D-02 (2026-12-31, usuario solicitante). Al cerrar sesión manualmente, el frontend oculta la pantalla protegida, limpia la credencial y los datos privados en memoria, y abre el inicio de sesión. Al volver a ingresar, dirige a la pantalla inicial autorizada. Si la sesión vence, conserva la ruta para que la cuenta autora pueda retomar la última versión guardada del borrador. Implementado en `AuthContext.tsx`, `RequireAuth.tsx`, `LoginPage.tsx`, `auth-api.ts` y `AppLayout.tsx`.

#### Aclaraciones para B.1 — 2026-12-08

El responsable confirmó durante la implementación de B.1:

- La persona creadora puede guardar las páginas de su borrador mientras conserve `crear:ficha_inicial`. Una asignación a otra persona no concede esta edición.

- El 2026-12-09, el responsable del proyecto confirmó que Secretaría puede listar y abrir en modo de consulta las Fichas Iniciales que confirmó con su propia cuenta. El backend conserva la capacidad `crear:ficha_inicial` y el alcance de expedientes activos. Para las confirmadas compara la firma de confirmación de la 051 con la cuenta autenticada. Los borradores conservan su control de autoría. Implementación local en el controlador, servicio y repositorio de Ficha Inicial y en la actualización de bandejas del asistente React.
- Actualización D-02 (2026-12-29, usuario responsable del proyecto). Toda cuenta con `crear:ficha_inicial` puede listar y abrir las Fichas Iniciales que firmó, incluido Médico. Esta regla sustituye el requisito de rol Secretaría del 2026-12-09. El listado y el detalle siguen filtrados por firma de la cuenta y expediente activo. Archivos de implementación: controlador, servicio y repositorio de Ficha Inicial, y navegación de Admisión.
- Actualización D-02 (2026-12-29, usuario responsable del proyecto). La bandeja de Fichas Iniciales confirmadas muestra el nombre y el DPI/CUI u otro documento de identificación registrado cuando corresponda. Se mantiene el alcance de expedientes activos y fichas firmadas por la cuenta. Implementación en el repositorio de Ficha Inicial y la bandeja de Admisión.
- `gestionar:categorias_aprobadas` autoriza consultar Valores Otros y actualizar sus etiquetas.
- Quien tenga `consultar:perfil_compartido` puede consultar el perfil básico de cualquier expediente. Este acceso no amplía el alcance de las narrativas, la atención especializada ni los documentos.

- El responsable confirmó un selector independiente de país de nacionalidad. Admisión consulta el catálogo de países y guarda la selección como `nacionalidad_pais_id` en la fotografía demográfica del borrador. El país de origen conserva su campo propio. La nacionalidad declarada continúa siendo un dato separado de la fotografía.

- El responsable confirmó que Administración como rol adicional vigente puede asignar y revocar roles. API y trigger comprueban `asignar:roles_ambitos` en el rol principal o en una asignación adicional vigente. Las migraciones 047 y 048 versionan los dos SQL ya aplicados en el ensayo anterior con sus bytes originales. La 049 incorpora la regla aprobada. Conciliar hashes por ambiente antes de desplegar.
- Para D-04, el responsable confirmó que solo puede descartar un borrador de área quien lo capturó y conserva autorización vigente en esa área. Se comprueban autoría, área del tipo persistido, expediente activo, estado y versión en la transacción auditada. La ruta no habilita corrección de fichas confirmadas.

- El responsable confirmó que para B.1 la referencia interna se acredita por el área de destino registrada. No se exige que Coordinación marque la recepción. La capacidad y la asignación vigente deben corresponder a ese mismo expediente y área. La 050 agrega un identificador de área a la derivación. Las referencias históricas sin destino verificado no conceden acceso.

#### Propuesta técnica de asignaciones adicionales — 2026-12-08

##### Revisión de implementación anterior — 2026-12-08

- Por indicación de Julio Tzicap se revisaron además `SeguridadService`, `MatrizAccesoRepository`, `SesionesRepository` y pruebas en `e43111e`. No se considera que los mecanismos deban reconstruirse desde cero.
- Ya existe implementación anterior para: asignar/revocar con actor y motivo en transacción, bloquear un segundo principal, conservar asignaciones adicionales sin reemplazar principal, exigir vencimiento de Digitalización y consultar capacidades de asignaciones vigentes. Al asignar un principal se sincroniza `empleado.rol_id`; ambos modelos se mantenían relacionados.
- `SesionesRepository.vigente` exige al menos una asignación vigente. Esto rechaza una sesión cuando no queda ninguna asignación válida, pero permite continuar si queda otra. El trigger de revocación no basta para certificar el tratamiento completo de un vencimiento por paso del tiempo. La propuesta anterior debe leerse a la luz de esta evidencia, sin volver a pedir como nueva una decisión ya acreditada.
- Compatibilidad pendiente: el repositorio anterior busca roles con `id_area IS NULL` y códigos como `coordinador_area` y `coordinacion_albergue`; la matriz actual usa roles específicos por área, como `coordinador_medicina` y `coordinador_albergue`. No copiar estas consultas sin adaptar y probar sus equivalencias contra los catálogos aprobados. La tabla de asignaciones sigue ausente en el ambiente actual inspeccionado.

- Responsable de revisión: Julio Tzicap. Estado: propuesta para revisión; no autoriza ejecución en Neon ni cambio de reglas.
- Antecedente recuperado: `e43111e:database/migrations/035_matriz_roles_autorizacion.sql`, tabla `usuario_rol_asignacion` y repositorio de autorización de la misma revisión. Esa migración histórica no pertenece al inventario actual y no debe copiarse ni ejecutarse completa: también cambia catálogos, coordinaciones y módulos ajenos a B.
- Situación comprobada: la base de pruebas actual no contiene `usuario_rol_asignacion`; conserva `empleado.rol_id`, `rol.id_area`, `asignacion_expediente` y `coordinacion_usuario`. La API actual publica únicamente capacidades del rol principal.
- Alcance propuesto de una futura migración nueva: tabla de asignaciones con ID bigint, usuario, rol, área, inicio/fin de vigencia, responsable/motivo de asignación y responsable/fecha/motivo de revocación. Referencias a catálogos existentes; no crear roles o capacidades ni modificar registros clínicos. Preservar el rol principal heredado hasta aprobar la transición.
- Invariantes propuestas: fin posterior al inicio; motivos no vacíos; revocación coherente con fecha y responsable; impedir duplicados de asignación abiertos por usuario/rol/área; conservar historia sin borrado. Revisar por separado unicidad con asignaciones vencidas y futuras para no impedir renovaciones legítimas.
- Auditoría: contexto del usuario autenticado en la misma transacción. No importar el backfill histórico que atribuye la asignación al propio usuario sin validar quién autorizó la transición.
- Integración propuesta: resolver asignaciones vigentes en el servidor, incluyendo área; comprobar permisos y ámbito con la misma asignación, evitando combinar el permiso de un área con la asignación de otra. Los listados deben aplicar el mismo límite en SQL. Mantener denegación por defecto cuando falte autorización.
- Expiración: el trigger histórico solo actúa cuando una fila se actualiza; el simple paso del tiempo no dispara un trigger. Por ello no acredita revocación al vencer Digitalización. Se requiere validación temporal en cada solicitud y definir cuándo revocar sesiones si el usuario conserva otro rol vigente.
- Decisiones necesarias antes de producir SQL ejecutable: (1) conservar `empleado.rol_id` como autoridad del principal e introducir solo adicionales, o migrar todas las asignaciones a una tabla; (2) al vencer Digitalización, revocar todas las sesiones del usuario o solo el contexto de Digitalización si conserva otro rol; (3) aprobar procedimiento y actor de conciliación inicial.
- Pruebas previstas: principal intacto; adicional válido/futuro/vencido/revocado; dos áreas simultáneas sin cruce de privilegios; concurrencia de asignación/revocación; cuenta inactiva; expiración de Digitalización; auditoría y rollback; API y URL directa. Ensayo real únicamente en destino aislado con limpieza autorizada.
- Siguiente paso: resolver estas tres decisiones con el responsable y coordinar numeración con E; preparar una migración incremental revisable y sus pruebas. No se marca B como terminado.

### D-03 — Almacenamiento y ciclo de vida de documentos

- Estado: pendiente, prioridad crítica.
- Decisión requerida: proveedor de objetos, credenciales, acceso firmado, antivirus, copias, retención, formatos permitidos y procedimiento de recuperación.
- Impacto: privacidad, disponibilidad y operación de documentos adjuntos.

### D-04 — Reglas completas de formularios

- Estado: reglas generales confirmadas el 2026-12-08 por el usuario responsable del proyecto. Mapeo por variante pendiente parcialmente.
- Decisión requerida: campos obligatorios por área y variante, repetibilidad, catálogos, flujo de corrección y transiciones autorizadas entre `BORRADOR`, `CONFIRMADO` y `DESCARTADO`.
- Impacto: validación, esquema, interfaces y reportes.
- Resolución parcial (2026-12-07; responsable: usuario responsable del proyecto): los borradores de ficha inicial y de área se descartan lógicamente tras siete días sin actualización; cada creadora puede descartar su borrador sin proporcionar motivo. Mostrar aviso rojo con días restantes cuando falten cuatro días o menos. La ficha inicial confirmada exige los datos necesarios para reportes; las fichas de área requieren completar su información. Quedan pendientes el detalle de campos y las excepciones del flujo de corrección. El cambio del plazo en el servicio de área está implementado localmente, pendiente de integración y verificación completa.

- Confirmación: todos los campos aplicables de la variante deben estar completos. El borrador admite captura parcial. Fuente aportada por el responsable: [Campos de fichas de área](https://docs.google.com/document/d/13JxtFGlq7D9jEcwGpP3Z_wKBNm8iTZbG4XlXyfHXS0Y/edit).
- Corrección: se puede corregir toda la información de la ficha mientras siga vigente la autorización personal, revocable y de 24 horas. Cada guardado registra actor, fecha, cambios y un motivo general propio. Un mismo motivo cubre los campos del guardado correspondiente.
- Cobertura de la fuente: nueve variantes de Psicología, Social, Medicina y Legal. Guardería se contrastó por separado con su ficha específica. La edad deriva de la fecha de nacimiento y los datos de identidad se leen de sus campos canónicos. Las variantes de Medicina aún no declaran sus campos de escritura en el contrato del motor común.
- Guardería (2026-12-08, Ficha guarderia.docx aportada por el responsable del proyecto): número de ficha, ingreso, identificación y domicilio del niño, responsable, situación socioeconómica, madre y padre, escolaridad, salud y observaciones. El responsable del proyecto autorizó «No aplica» o «No disponible» según corresponda en los campos aplicables a la excepción. Es obligatorio registrar al menos una persona responsable identificada con nombre, DPI, parentesco y teléfono. La migración 052 protege ese requisito al confirmar.
- Hoja de Referencia: el validador de detalle comprueba destino, origen, motivo y recomendaciones. Identidad, edad y firma se verifican por sus flujos correspondientes.

- Firma (2026-12-08, confirmada por el responsable): la firma de una ficha es la cuenta autenticada que confirma. La base guarda esa cuenta y la fecha de confirmación, preserva la firma frente a correcciones y rechaza nuevos PDF como firma. Los adjuntos ordinarios se mantienen disponibles. Las fichas históricas conservan sus evidencias y no reciben una firma inventada.

### D-05 — Reglas de Social y Albergue

- Estado: pendiente.
- Decisión requerida: riesgos y cierres estructurados de Social, significado/reapertura de `CERRADA`, relación entre Albergue y documentos/formularios, y manejo de eventos históricos migrados.
- Impacto: integridad del expediente y trazabilidad.

### D-06 — Reportes, impresión y firmas

- Punto D.5. Los listados usan número consecutivo dentro del período, beneficiaria, fecha local de creación, edad y procedencia (departamento y municipio). MINGOB presenta sus cuatro columnas de rangos y «Edad sin dato». La numeración se recalcula en cada filtro y se conserva al cargar páginas. Excel XML y PDF se generan con el resultado completo del filtro. El 2026-12-10 el usuario confirmó que Dirección y Administración general pueden consultar, imprimir y exportar ambos listados con filtros por año y mes. La semilla 003 concede las tres capacidades por separado.

- Estado: pendiente.
- Decisión requerida: responsables, alcance, indicadores, períodos, exportación, formatos imprimibles y tratamiento de firmas físicas o digitales.
- Impacto: reportes consolidados y cumplimiento operativo.

### D-07 — Despliegue y continuidad operativa

- Estado: pendiente.
- Decisión requerida: proveedor, separación de servicios, dominios/CORS, secretos, health checks, monitoreo, respaldos, RPO/RTO y criterios de carga/aceptación.
- Impacto: publicación segura y recuperación ante fallos.

### D-08 — Alcance de experiencia cliente

- Estado: pendiente.
- Decisión requerida: navegadores y dispositivos soportados, accesibilidad, internacionalización, pruebas end-to-end y licencias de plantillas o recursos externos.
- Impacto: criterios de aceptación del frontend.

### D-09 — Estandarización ORM para operaciones de módulos de área

- Estado: pendiente de revisión técnica.
- Decisión requerida: definir qué operaciones de los módulos de módulos de área (`Social`, `Legal`, `Guardería`, `Evolución` y servicios compartidos) se migrarán a repositorios TypeORM estandarizados y cuáles conservarán SQL parametrizado por necesitar JSONB, CTE, bloqueos, funciones PostgreSQL o proyecciones complejas.
- Criterio obligatorio: no convertir una consulta sólo por eliminar SQL. Cada caso debe compararse con la guía de herramientas de `GUIA_TECNICA.md`, conservar transacciones, autorización, auditoría, paginación y resultado observable.
- Alcance de revisión: inventariar cada `query(...)`, identificar si vive en servicio o repositorio, justificar la herramienta elegida y priorizar primero las consultas simples que hoy estén fuera de un repositorio.
- Impacto: consistencia de persistencia, mantenibilidad y cobertura de pruebas; puede requerir cambios graduales en módulos compartidos.
- Evidencia: uso actual híbrido de TypeORM y SQL en `src/common/registros-area/`, formularios relacionados y repositorios compartidos.
- Resolución: dejar vacía hasta que se apruebe el inventario, responsable, orden de migración y criterios de aceptación.
- Avance acotado del 2026-11-12: Eduardo solicitó explícitamente rehacer Legal por módulo y dejar la rama `legal` preparada para revisión. Sus seis rutas y la variante `LEGAL` del motor común usan repositorios TypeORM; la auditoría y la edad histórica mantienen las excepciones PostgreSQL documentadas. El alcance y la verificación están en `src/modules/formularios/legal/README.md`. Esto no resuelve la migración de las otras áreas ni cambia las decisiones pendientes de producto, autenticación o despliegue.

## Formato para agregar o resolver una duda

Copiar este bloque. No marcar una decisión como confirmada sin responsable y evidencia.

```md
### D-XX — Título breve

- Estado: pendiente | en análisis | confirmada | implementada pendiente de despliegue | descartada.
- Responsable de decidir: nombre, rol o equipo.
- Fecha de registro: AAAA-MM-DD.
- Contexto: qué parte del sistema afecta y por qué se necesita decidir.
- Decisión requerida: pregunta concreta que el equipo debe responder.
- Opciones consideradas: alternativas y sus límites.
- Impacto: cambios previstos en datos, API, interfaz, seguridad, operación o pruebas.
- Evidencia: archivos, migraciones, incidencia o acuerdo que fundamentan el punto.
- Pregunta para el equipo: pregunta breve y concreta que requiere respuesta; indicar qué implementación queda bloqueada.
- Resolución: dejar vacía mientras esté pendiente; al resolver, indicar decisión, fecha, responsable y archivos actualizados.
```

Al resolverla, conservar el identificador, cambiar el estado, completar
`Resolución` y actualizar en el mismo cambio las migraciones, contratos o
guías técnicas afectados.

### D-10 — Traslado y familiares en Guardería

- Estado: parcialmente resuelta; registro local del 13 de noviembre de 2026. Ver resolución parcial y D-12 para responsables; D-11 para paternidad.
- Contexto: el mockup solicita personas que llevan/recogen, personas adicionales autorizadas, datos de madre/padre y número de proceso de la madre. Los contratos HTTP revisados no entregan ni guardan estos bloques para Guardería.
- Impacto inicial: faltaba la captura de estos bloques. El avance actual de responsables está en D-12; no se presupone autorización a partir de paternidad u otro vínculo familiar.
- Pregunta: ¿en este ciclo se capturan aquí las personas que llevan/recogen, o solo se consultan autorizaciones registradas por otro módulo? Ejemplo: una abuela puede estar declarada como familiar sin permiso para recoger.
- Pregunta: ¿qué registro identifica a la madre y al padre del niño? No asignar automáticamente a la beneficiaria como madre si esa relación no está registrada.
- Pregunta: si hay varios procesos legales, ¿cuál número debe mostrarse en Guardería y quién autoriza su consulta? Ejemplo: dos juicios distintos de una misma beneficiaria.
- Continuación permitida: identificación del niño, ficha, fechas, situación familiar textual, escolaridad, salud y operaciones existentes con contratos ya definidos. Sin cambios de BD ni permisos nuevos.


### Resolución parcial D-10 — Madre y responsables de Guardería

- Estado: confirmada parcialmente; implementación local por completar.
- Responsable de decidir: Eduardo, tras consultar con el equipo.
- Fecha: 2026-11-13.
- Evidencia: respuestas explícitas del chat del proyecto.
- Resolución: todo niño atendido en Guardería tiene como madre a una beneficiaria con ficha inicial. Los datos de madre y padre deben consultarse desde esa fuente, sin duplicarlos ni editarlos en Guardería.
- Resolución: los responsables adicionales se registran dentro del módulo Guardería. Registrar uno lo autoriza a recoger y trasladar al niño. Sus datos acordados son nombre completo, CUI (etiqueta DPI/CUI), relación o parentesco y teléfono.
- Archivos de esta entrega: componente DatosMadreGuarderia, editor de Guardería y pruebas del componente. Se conserva el CUI enmascarado del contrato existente.
- Brecha encontrada: la ficha inicial implementada contiene personas agresoras, pero no identifica explícitamente al padre de cada niño. No se toma al agresor o cónyuge como padre por inferencia; se solicitó ubicación del campo.
- Pendiente técnico: el esquema revisado no incluye una tabla de autorizaciones de traslado. familiar_declarado depende de formulario_area y guarda parentesco_id, no una relación libre ni una autorización de Guardería. No se reutiliza como autorización de forma implícita.
- Pendientes independientes: selección de proceso legal de la madre y nuevo SQL de hoja evolutiva.

- Comprobación adicional: la entidad NinoEntity y GuardarHijoPaginaDto tampoco incluyen identidad del padre. El campo reconocido es booleano y no identifica a una persona. La opción «Padre» en hechos de violencia se refiere al vínculo del agresor con la beneficiaria, no a paternidad del niño.

### D-11 — Identidad del padre por niño y lugar de captura

- Estado: estructura autorizada e implementada localmente; captura e integración pendientes. Ver resolución D-11 al final de este documento.
- Responsable de decidir: equipo de proyecto y encargado de BD, con Eduardo.
- Fecha de registro: 2026-11-13.
- Contexto: existe familiar_declarado con vinculo PADRE asociado a formulario_area, pero no se encontró un flujo de captura de identidad del padre ni una relación explícita de paternidad por niño en ficha inicial.
- Decisión requerida: confirmar dónde se captura, cómo se vincula al niño, qué datos son opcionales y si se distingue padre biológico de padre legal.
- Opciones consideradas: adaptar el modelo existente o crear una tabla específica vinculada al niño. La propuesta padre_nino y sus columnas compartidas en el chat son orientativas, no un esquema aprobado.
- Impacto: ficha inicial, consulta de Guardería, contrato API, entidades ORM, auditoría y eventual migración nueva. No modificar migraciones aplicadas.
- Evidencia: revisión de NinoEntity, GuardarHijoPaginaDto, familiar_declarado, pantallas de ficha inicial, Psicología y consulta de Medicina; consulta en solo lectura al laboratorio local.
- Pregunta para el equipo: ¿capturamos al padre en la ficha inicial de cada niño? ¿Registramos una sola persona o diferenciamos padre biológico y legal? ¿Adaptamos familiar_declarado o aprobamos una tabla propia?
- Parte bloqueada: captura y persistencia de paternidad, migración y consulta definitiva de esos datos en Guardería. No asumir paternidad por vínculo de agresor ni autorización de recogida por paternidad.
- Resolución:
- Instrucción anterior: mantener en espera. Sustituida para la estructura por la autorización posterior de Eduardo de crear la tabla y distinguir vínculos biológico y legal.

### Trabajo independiente que puede continuar

- Responsables adicionales de Guardería: captura local implementada y probada según D-12; pendiente revisión del equipo e integración de autenticación definitiva.
- Revisar la correspondencia entre mockup y campos ya disponibles de Guardería; comprobar errores por campo, conservación de datos y navegación.
- Mantener y ampliar QA de los flujos existentes: borrador, reapertura, confirmación, conflictos de versión, inscripción y PDF.
- Mantener en espera la hoja evolutiva hasta recibir el SQL definitivo y el número de proceso materno hasta definir su selección y acceso.


### D-12 — Captura local de responsables adicionales de Guardería

- Estado: implementada localmente, pendiente de revisión e integración del equipo.
- Responsable de decidir: Eduardo; autorización explícita del 2026-11-13 para continuar responsables sin afectar otros módulos.
- Evidencia: respuestas «1. sí puede; 2. me parece» sobre autorización para recoger/trasladar y los cuatro datos; petición posterior de implementarlo siguiendo las reglas del repositorio.
- Resolución: registrar nombre completo, CUI, relación o parentesco y teléfono en Guardería. El registro constituye autorización para recoger/trasladar; no se deduce de paternidad.
- Implementación: tabla exclusiva guarderia_responsable vinculada a ficha_guarderia, creada mediante migración nueva 010. La propuesta experimental de laboratorio no se aplicó y fue retirada del árbol vigente el 2026-11-24; su historial permanece en Git. No se alteraron tablas de otros módulos.
- Contrato: GET y POST /api/v1/guarderia/beneficiarias/:beneficiariaId/fichas/:formularioId/responsables; PATCH en /:responsableId. Se usa la versión de la ficha, paginación y motivo. La API verifica caso, área y estado; identidad técnica habilitada solo en desarrollo/pruebas.
- Flujo conservado: captura y corrección ordinaria en borrador; fichas confirmadas quedan en consulta conforme al motor actual. No se amplían permisos ni se resuelve la corrección posterior a confirmación pendiente en D-04.
- Persistencia: repositorios TypeORM; auditoría y versión mediante mecanismos existentes, dentro de la misma transacción. Sin borrado físico ni cambio de formulario de origen.
- Verificación: 24 pruebas de integración aprobadas, incluida React/HTTP/PostgreSQL; 187 pruebas web aprobadas. La prueba web que exige servidor se ejecuta dentro del laboratorio y se omite en la suite ordinaria.
- Límites: no hay revocación nueva ni autorización productiva implementada. Paternidad D-11 y hoja evolutiva siguen pendientes. El chequeo global sigue bloqueado por crear-nino.dto faltante; no se alteró ese módulo.
- Archivos y evidencia detallados: QA_GUARDERIA_RESPONSABLES.md.


## Evidencia local adicional — revisión de Legal y Social (2026-11-13)

Por petición de Eduardo se corrigieron validaciones de cabecera y la correspondencia entre ficha y beneficiaria en la presentación del cliente. No cambia las decisiones de autenticación ni autoriza reglas nuevas. Legal pasó 31 pruebas de integración; Social 29; frontend 225; contratos/scripts de Postman 6. Informe: QA_LEGAL_SOCIAL_REVISION.md. No se realizaron operaciones Git ni cambios de esquema o BD compartida. La autorización definitiva del servidor y el bloqueo del DTO de Niños continúan pendientes.


### Resolución D-11 — autorización de estructura de paternidad (2026-11-13)

- Responsable: Eduardo, comunicando permiso del equipo para crear la tabla propuesta vinculada al niño.
- Evidencia: «Me dieron permiso de crear la tablas padre conectando a niño como lo planteamos» y respuesta explícita «Distinguir biológico y legal».
- Estado: estructura autorizada para desarrollo y pruebas locales; captura, consulta y autorización productiva por integrar.
- Resolución: nueva tabla padre_nino con nino_id, nombre, cui, telefono, direccion, fechas y version; tipo_vinculo distingue BIOLOGICO y LEGAL. Los datos personales son opcionales según la propuesta aprobada. No se presume identidad por agresor, convivencia o parentesco.
- Límite: no se ha definido un máximo institucional de personas por tipo ni unicidad global de CUI; no se impone UNIQUE(nino_id) ni UNIQUE(nino_id,tipo_vinculo). La misma persona puede tener ambos tipos mediante registros diferenciados, y compartir paternidad con varios niños.
- No concede autorización de recogida/traslado. La decisión de responsables de Guardería es independiente.
- Archivos previstos: database/migrations/016_padre_nino.sql; src/modules/ninos/entities/padre-nino.entity.ts; pruebas y ejecutor local propios.
- Se revoca la espera anterior solo para esta estructura aprobada. No se autoriza modificar la BD compartida, publicar a Git ni completar por inferencia reglas de captura/permisos aún pendientes.

- Resultado de D-11: migración 011 aplicada primero en PostgreSQL desechable y luego exclusivamente en guarderia_qa_c4fa143d (loopback 55510). Nueve pruebas de paternidad y 24 de regresión Guardería aprobadas. Entidad ORM añadida sin cambiar módulos/controladores existentes. Informe: QA_PADRE_NINO.md.


### Corrección de alcance D-11 — captura del padre en Guardería

- Estado: confirmada por Eduardo en el chat del proyecto.
- Fecha: 2026-11-13.
- Resolución vigente: Guardería recolecta los datos del padre del niño, distinguiendo BIOLOGICO y LEGAL. No se modifica ficha inicial ni su apartado de hijos para implementar esta captura.
- Sustituye la propuesta anterior de capturar paternidad desde ficha inicial. La madre se sigue consultando desde el expediente existente; no cambia su origen.
- La tabla padre_nino conserva su vínculo al niño. Su ubicación de captura será Guardería, sin inferir permisos de recogida/traslado por paternidad.
- Situación actual: captura, consulta y corrección implementadas localmente en Guardería; ver QA_CAPTURA_PADRE_GUARDERIA.md. No se modificó la pantalla de ficha inicial.


### Implementación local D-11 — captura de paternidad en Guardería

- Autorización: Eduardo solicitó implementar la captura después de confirmar que corresponde a Guardería y no a ficha inicial.
- Alcance: GET/POST /api/v1/guarderia/beneficiarias/:beneficiariaId/hijos/:ninoId/padres y PATCH en /:padreId; sección Madre y padre de Guardería. Reutiliza tabla y entidad de la migración 011, sin nueva migración.
- Registros independientes por niño y tipo BIOLOGICO/LEGAL, con datos personales opcionales. No se deduce permiso de recogida. No se copian datos de agresores ni se modifica ficha inicial.
- Correcciones: motivo y versión del registro paterno; auditoría transaccional. No cambian la versión de la ficha del área ni sus transiciones. Las escrituras comprueban niño y expediente activos. Los permisos definitivos siguen pendientes de autenticación; el contexto local solo opera en Guardería y se deniega en producción.
- Verificación: 30 pruebas de integración de Guardería (incluido React/HTTP/PostgreSQL), 234 pruebas web y 2 de contrato/scripts Postman aprobadas. Guardado y reapertura manual en Brave comprobados con datos ficticios.
- Informe: QA_CAPTURA_PADRE_GUARDERIA.md. Sin operaciones Git ni BD compartida; el DTO de Niños faltante continúa siendo un bloqueo del chequeo global.


### Avance local D-10 — estado civil y ocupación maternos

Por petición explícita de Eduardo, Guardería consulta estadoCivilId y ocupacionId del perfil materno existente y presenta sus nombres usando los catálogos actuales. No se duplica información ni se modifica ficha inicial, BD o contrato HTTP. La vista distingue ausencia de dato, referencia no resuelta y error de consulta; cada catálogo falla/reintenta por separado. Ver QA_GUARDERIA_DATOS_MADRE.md: 240 pruebas web y 31 de integración aprobadas. El proceso legal de la madre sigue pendiente de selección y acceso confirmados por el equipo.


### Resolución D-10 — número de hoja de vida de la madre

- Estado: confirmada por Eduardo; implementación local.
- Fecha: 2026-11-13.
- Evidencia: Eduardo aclaró que «hoja de vida» es la ficha inicial y confirmó el cambio.
- Resolución: el texto «Número de proceso de la madre» del mockup corresponde al número de ficha inicial de la madre. Guardería lo consulta desde fichaInicial del perfil del expediente; no consulta Legal ni crea otro identificador.
- Esta resolución cierra la duda anterior sobre selección de un proceso legal para este campo. No se añaden tablas, columnas, contratos o captura en ficha inicial.
- Presentación: se prioriza correlativo; si aún no existe, se conserva la convención de ficha inicial «Ficha #id», distinguiendo el identificador interno de un correlativo asignado. Sin ficha disponible se muestra Sin registrar.
- Archivos: NumeroFichaInicialMadre.tsx, GuarderiaEditorPage.tsx y pruebas; documentación de alcance actualizada.


### Nota de organización modular — 2026-11-14

Por la petición de Eduardo de separar la infraestructura y los paquetes de cada área, la entidad padre_nino de la reconstrucción de Guardería se ubica en src/modules/formularios/guarderia/entities/padre-nino.entity.ts. Sustituye la ubicación técnica prevista en Niños que figura en notas históricas anteriores. No cambia el esquema aprobado, su vínculo al niño ni la decisión de capturar en Guardería. La base común no instala esa entidad: entra únicamente con el paquete de Guardería.


### Alineación técnica del frontend — 2026-11-14

Eduardo solicitó alinear Legal, Social y Guardería con los módulos del equipo. Las reconstrucciones utilizan apiRequest y la representación ApiError.body públicas, useQuery/useMutation y el QueryClient existente. La fachada http.ts delega al mismo transporte y reexporta la misma clase para consumidores publicados; no define otra configuración ni otro cliente. Se conservan los borradores, la cancelación de consultas y el bloqueo ante respuestas de escritura inciertas. No cambia el contrato del backend ni las reglas de negocio.


### D-13 — Los documentos PDF no requieren aprobación

- Estado: confirmada por Eduardo e implementada en esta entrega.
- Responsable de decidir: Eduardo, responsable del alcance indicado en el chat.
- Fecha: 2026-11-18.
- Evidencia: «No es necesaria esa aprobación, quita eso».
- Resolución: no existe un paso de aprobación o revisión de PDF. Al cargar un archivo válido queda disponible para consulta, descarga y nuevas versiones con los permisos del área. Su estado operativo es VIGENTE; una anulación autorizada lo cambia a ANULADO conservando archivo e historial.
- Interfaz y API: se retiran pendientes de revisión, estado/filtro documental BORRADOR y mensajes que sugieran autorización posterior. VIGENTE no depende del antiguo estado_revision_codigo. El resumen presenta documentos anulados en lugar de pendientes de revisión.
- Compatibilidad: las columnas y migraciones históricas de revisión se conservan en BD sin utilizarlas para permitir o bloquear el flujo. No se marca artificialmente ningún archivo como revisado ni se inventa un aprobador; no se borra información histórica.
- Alcance: sólo documentos. No cambia la confirmación de fichas de las áreas, su auditoría, los permisos definitivos o el proveedor de almacenamiento pendientes en D-02/D-03.
- Sustituye la duda anterior sobre quién aprobaría PDFs. No es un requisito pendiente y no bloquea el PR.

### Depuración autorizada de D-13 — 2026-11-24

Eduardo solicita retirar restos sin uso de la implementación anterior. La entidad
documental deja de mapear las tres columnas de aprobación retiradas. La migración
024 conserva sus valores y el catálogo en archivo_revision_documental, fuera del
flujo operativo, antes de quitar columnas, CHECK/FK e índice dependientes. No se
borran documentos, versiones, actores ni auditoría. Esta resolución sustituye la
conservación indefinida de esas columnas en la tabla operativa descrita en D-13.
Su aplicación en un ambiente compartido sigue pendiente de respaldo y revisión
del encargado. La API funciona antes y después de 024; no activa migraciones al
arrancar. No se retiran funciones activas de serialización o protección documental.

### Normalización final de inventario — 2026-11-24

- Estado: autorizada por Eduardo; código verificado localmente, despliegue compartido pendiente del encargado.
- Resolución: sustituir el PR 36 por una entrega conjunta en depuracion. Las migraciones incrementales se numeran 003–024 sin colisiones, manteniendo el orden histórico completo, incluidos los prerrequisitos de Seguridad.
- Trazabilidad: manifest.json reconoce nombres y hashes anteriores, incluidos los nombres propuestos en el PR sustituido. Las referencias numéricas en acuerdos históricos describen la numeración de entonces; usar el manifiesto para localizar el archivo vigente.
- Contenido: 21 scripts históricos conservan sus sentencias. Sólo se reemplaza un comentario de cabecera que nombraba la distribución personal anterior; se conserva su hash original en el manifiesto. No se reescriben migraciones aplicadas en ninguna base.
- Operación: un renombre NO constituye una migración nueva. El verificador compara el registro aportado sin conectar a BD ni ejecutar SQL. El encargado debe cotejar los objetos reales y no reaplicar nombres equivalentes.
- Depuración: se retira la propuesta experimental no aplicada; no se supone que sus tablas existan en el servidor ni se ejecutan borrados a ciegas.

### D-14 — Semántica y alcance del tablero de reportes administrativos

- El documento «Reportes de administración» aportado por el usuario enumera las 18 acciones del bloque 17. Se usan los códigos del catálogo existente y se agrega «Otra» con descripción obligatoria al seleccionarla. La captura actual ofrece una acción por Ficha Inicial, en «Entrevista y cierre», y admite fichas históricas sin acción registrada. El consolidado agrupa los textos manuales en «Otra» y la ficha conserva el texto original.

- Cambio solicitado el 2026-12-10. Agregar «Acción realizada» a la Ficha Inicial mediante una migración si el esquema lo requiere. El bloque 17 usará esa captura para las fichas iniciales confirmadas del período. La validación anterior con Motivos de consulta corresponde a la fuente provisional. Queda por acordar qué opciones se podrán registrar y si una ficha admite varias acciones. El catálogo vigente de Hoja Evolutiva incluye acciones de seguimiento y administrativas, por lo que se debe confirmar qué opciones corresponden al primer contacto.

- El usuario autorizó provisionalmente el 2026-12-10 usar las selecciones activas de Motivo de consulta como fuente del bloque de primera atención. La pantalla indica que el resultado se basa en motivos. Si se aprueba un registro específico de acciones realizadas, revisar la fuente del bloque y conservar el indicador independiente de motivos de visita.

- El responsable precisó el 2026-12-10 que primera atención se refiere exclusivamente al primer contacto en que se llena la Ficha Inicial. La hoja evolutiva documenta la atención posterior a la referencia a un área, incluida la primera sesión de esa área. Esa hoja queda fuera de este indicador.

- Aclaración del 2026-12-10, comunicada por el usuario a partir de Filix. El bloque de primera atención solo contabiliza las acciones realizadas en la Ficha Inicial. Las demás acciones realizadas dentro del período corresponden a un conteo distinto, fuera de esta versión. El vínculo por expediente y la fecha de la entrada evolutiva son insuficientes para identificar una acción de Ficha Inicial. Queda por confirmar el campo o vínculo canónico que identifica esas acciones.

- Estado: parcialmente resuelta; pendiente de normalización de catálogos e indicadores derivados.
- Responsable de decidir: equipo de proyecto y responsable institucional de Administración.
- Fecha de registro: 2026-11-25.
- Contexto: se recibió la especificación del tablero administrativo con 17 bloques de indicadores, filtros por año y mes, y agrupaciones demográficas, de atención, violencia, referencias y acciones. El módulo `reportes` no tiene todavía contratos ni consultas implementadas.
- Decisión requerida: definir la fuente, la fecha de corte, la unidad de conteo y el tratamiento de registros incompletos para cada indicador antes de presentar cifras institucionales.
- Opciones consideradas: contar expedientes, fichas iniciales confirmadas, formularios de área, entradas de hoja evolutiva o personas distintas. Cada opción altera totales, especialmente cuando una beneficiaria tiene atención inicial y seguimientos durante el mismo período.
- Impacto: consultas, índices, contratos HTTP, controles de autorización, interfaz, exportación, pruebas y documentación de indicadores.
- Evidencia: especificación recibida el 2026-11-25; `src/modules/reportes/`; `test/fixtures/01_new_horizons_postgresql.sql`; `test/fixtures/02_ampliacion_formularios.sql`; D-06.
- Pregunta para el equipo: para los bloques restantes, confirmar el límite de rangos de edad, el tratamiento de categorías sin dato y la relación exacta entre los catálogos de motivos, acciones, referencias y los registros existentes.
- Resolución parcial (2026-11-25, responsable: Julio Tzicap, alcance explícito recibido en el chat): una mujer atendida es una beneficiaria única que tenga, en el período filtrado, una ficha inicial confirmada o una ficha de seguimiento confirmada. El filtro de año y mes se aplica únicamente a la fecha de creación del registro, no a la fecha de atención, actualización ni confirmación. La gestación es un dato institucional de la ficha inicial. Los listados aportados para estado civil, escolaridad, ocupación, etnia, referencias, parentesco de agresor, tipos de violencia, motivos y acciones son los catálogos objetivo del tablero y deben existir en la persistencia institucional correspondiente.
- Actualización de alcance (2026-12-07; responsable: usuario responsable del proyecto): para esta primera versión, el total de mujeres atendidas y los 17 bloques consideran únicamente fichas iniciales confirmadas; seguimiento se definirá posteriormente. Se conserva el filtro por fecha de creación. La decisión sustituye la inclusión de seguimientos de la resolución anterior para esta etapa y requiere adaptar y probar las consultas existentes; no implica que ya estén corregidas.
- Pendiente técnico: el esquema actual conserva parte de los catálogos como tablas sin carga institucional; gestación y varios datos de ficha inicial se conservan en `ficha_inicial_seccion.contenido` JSONB; motivo de visita y acciones de seguimiento no tienen catálogo relacional vigente. No se crean tablas, migraciones ni índices hasta definir su mapeo y el contrato de captura/consulta.

### D-15 — Conciliación del entorno de pruebas previo a la refactorización consolidada

- Estado: resuelta para el entorno nuevo; la base anterior queda preservada para una conciliación posterior.
- Responsable de decidir: responsable institucional de los datos de prueba y equipo de base de datos.
- Fecha de registro: 2026-12-07.
- Contexto: la inspección autorizada y de solo lectura de la base de pruebas en Neon encontró un esquema parcial. Faltan `015_guarderia_responsables.sql` y `016_padre_nino.sql`; la serie histórica consolidada en `040` contiene componentes presentes y ausentes; `041–044` no están completas. No existe un registro de migraciones en la base que permita resolver el estado sólo por nombre.
- Conflictos confirmados: 11 grupos residenciales con 28 categorías; una ficha de Psicología con totales históricos de hijos; 10 movimientos de Albergue sin la nueva asignación normalizada; 37 beneficiarias con identificación anterior; 17 secciones con identificación en JSON; 11 estados de estudio, 4 estados de Albergue y 20 tipos de acompañante en uso. Las migraciones vigentes detienen expresamente estos casos para no inventar equivalencias ni perder historia.
- Decisión requerida: elegir entre (a) conservar los datos y aprobar una conciliación campo por campo antes de continuar, o (b) declarar desechable el contenido del ambiente, respaldarlo y reconstruir una base de pruebas limpia desde los fixtures y las migraciones vigentes. También debe confirmarse el respaldo o punto de restauración de Neon y la ventana de intervención.
- Impacto: mientras no se resuelva, no se deben ejecutar `040` completa ni `041–044`; hacerlo recrearía objetos existentes o fallaría después de transacciones parciales. No se aplicó SQL de escritura durante esta revisión.
- Evidencia: consultas de metadatos y conteos del 2026-12-07; `database/migrations/040_expediente_identidad_geografia_consolidada.sql` a `044_catalogos_reportes_administracion.sql`; D-01 y `database/migrations/README.md`.
- Resolución (2026-12-07, responsable: usuario responsable del proyecto): se eligió la opción 1, conservar sin cambios `nuevos_horizontes_pruebas` y crear `nuevos_horizontes_refactor_pruebas_20261207` como ambiente limpio. La base nueva se construye con los dos esquemas base y el plan versionado de migraciones, sin fixtures ni cuentas sintéticas. No se concilian ni se trasladan automáticamente los datos de la base anterior.
- Aplicación: la instalación limpia omite `025_area_albergue.sql`, sustituida integralmente por `042_integridad_historia_consolidada.sql`, y `029_autorizaciones_ficha_inicial.sql`, sustituida por `038_ficha_atencion_consolidada.sql`. Los archivos históricos y sus hashes se conservan; el manifiesto define la sustitución y el ejecutor genera el orden aplicable.

### D-25 — Contrato de contexto y correcciones entre frentes

- Estado: pendiente de coordinación técnica. Las reglas de D-02, D-04, D-05 y D-16 siguen vigentes.
- Responsable de decidir: responsables de A, B y C.
- Fecha de registro: 2026-12-08.
- Contexto: las rutas de atención consumen identidad del perfil y de la fotografía histórica. Formularios, documentos y notas requieren autorización por expediente y ámbito. El contrato transversal todavía no está documentado con estos consumidores.
- Opciones a revisar: una interfaz compartida de resolución de contexto y autorización, o contratos separados de perfil de Admisión y autorización de Seguridad con la misma identidad de expediente. Deben mantener restricciones de campos y una evaluación transaccional para correcciones personales.
- Pregunta para el equipo: ¿qué interfaz y códigos de permiso publicarán A y B para resolver expediente, contexto vigente, proyección de campos y autorización personal de corrección? Hasta acordarlo, quedan pendientes la activación integral de rutas de atención y la recuperación del resumen Social con datos del caso.
- Evidencia: inventario del Frente C en `INTEGRACION_MODULOS.md` y pruebas registradas en `VERIFICACION_CALIDAD.md`.
- Resolución: pendiente.

#### Creación de fichas específicas de área y uso de la referencia

- Resolución parcial confirmada el 2026-12-31 por el usuario responsable del proyecto. La referencia interna no es un requisito para crear la ficha específica del área. La referencia se conserva para auditoría y para los flujos autorizados de intercambio de información. La instrucción no define qué información nueva puede compartirse ni concede acceso a otras áreas.
- Evidencia: el alta común de fichas de área en `src/modules/formularios/shared/formulario-shared.repository.ts` comprueba la capacidad del área y la asignación personal vigente, sin consultar la referencia interna. En QA, el expediente ficticio 37 tenía referencia a Medicina. La cuenta `qa.medico` tenía capacidad de gestión y carecía de asignación vigente. El alta fue denegada y no creó una ficha.
- Resolución confirmada el 2026-12-31 por el usuario responsable del proyecto. Para crear una ficha específica basta la capacidad de creación o gestión que corresponda al área y un expediente activo. El alta no exige referencia interna ni asignación personal vigente. Se retira la comprobación de asignación en `src/modules/formularios/shared/formulario-shared.repository.ts`. La referencia se conserva para auditoría e intercambio autorizado. Los requisitos de consulta, edición, confirmación y de vinculación con el sujeto de la ficha se rigen por sus reglas vigentes.

- Aclaración posterior de QA para Coordinación: una capacidad de alta concedida por un rol de coordinación exige asignación personal vigente al expediente en el área de la ficha. Se mantiene el alta sin asignación cuando existe una concesión operativa independiente que la permite. La referencia interna sigue sin ser requisito del alta.

#### Contrato público de Hoja Evolutiva

- Fecha de registro: 2026-12-09. Responsables: A, B y C.
- La persistencia vigente se identifica por expediente, área y, si corresponde, niño. La migración 040 (bloque 067) retiró `entrada_evolutiva.formulario_id`; la 042 retiró `formulario_area.area_id`. La vista `v_hoja_evolutiva` mantiene `formulario_id` sólo como `NULL` de compatibilidad. El servicio público aún consulta ambas columnas retiradas, filtra por ficha y exige una ficha al registrar. La lectura interna de Social ya usa el esquema vigente.
- Pregunta: ¿se retira el filtro por ficha y se resuelve el contexto mediante expediente, área y sujeto, o debe conservarse un vínculo explícito con una ficha confirmada? Confirmar también el alcance de creación, corrección y consulta de revisiones con Seguridad.
- Impacto: lectura, creación y corrección públicas; el código puede fallar con 42703 antes de completar esos recorridos. No se debe interpretar `origen_id` como identificador de formulario sin un contrato que lo garantice. La corrección depende del contrato A/B/C y de los permisos de Seguridad.

#### Estancias de Albergue — lectura de Coordinación confirmada

- Permisos confirmados el 2026-12-31 por el usuario responsable del proyecto. Coordinación registra salidas temporales y confirma retornos con `gestionar:movimientos_albergue`. El trabajador consulta los pendientes con `consultar:movimientos_albergue`. La instrucción posterior del mismo día amplía su acceso para registrar y confirmar retornos con `registrar:movimientos_albergue`. La salida temporal sigue exigiendo gestión. La API, su documentación y la pantalla «Salidas y retornos» reutilizan las capacidades existentes, incluida la capacidad de consulta de la migración 065.

- Fecha y responsable: 2026-12-09, usuario responsable del proyecto.
- Ampliación confirmada el 2026-12-31 por el usuario responsable del proyecto: el trabajador de Albergue debe iniciar en el dashboard y consultar todas las estancias, el resumen y los movimientos como Coordinación. No se autoriza por ello el egreso ni otras operaciones de escritura. El usuario informa que aplicó la migración 064 en Neon; no se verificó independientemente. La lectura de movimientos se implementa localmente con `consultar:movimientos_albergue`, migración 065 y ajustes de API e interfaz; queda pendiente su ejecución y despliegue.
- Resolución: Coordinación puede consultar todas las estancias de Albergue sin asignación individual. Listado, búsqueda, detalle e historial usan la capacidad existente `gestionar:estancias_albergue`.
- Ampliación confirmada el 2026-12-09 por el usuario responsable: Coordinación consulta resumen general, movimientos y salidas pendientes de todas las estancias. Se aplican las capacidades vigentes de gestión de estancias y movimientos.
- Pendiente: para otras consultas limitadas a asignaciones personales, confirmar qué vínculo acredita la asignación y qué rutas y campos cubre `consultar:estancias_asignadas`. La consulta general de Albergue indicada arriba no depende de esa asignación.
- Implementación: `src/modules/albergue/albergue.controller.ts`. El permiso de egreso conserva su política propia.

### D-26 — Salida de Albergue sin una persona asignada y catálogo de estados

- Estado: pendiente. Responsable de decidir: equipo institucional de Albergue con Frente C.
- Fecha de registro: 2026-12-08.
- Contexto: 042 exige una cuenta interna o una persona externa identificada en cada salida. La interfaz anterior guardaba «Salió sola» como si fuera el nombre de una persona. La misma migración retiró los identificadores del catálogo `estado_albergue`.
- Pregunta para el equipo: ¿se mantiene suspendida la opción de salida sin persona asignada, o se aprueba una semántica y migración explícitas? Confirmar además si hay consumidores del endpoint `/albergue/estados` que deban migrar a fechas y estados derivados.
- Impacto: las salidas con persona identificada se verificaron. El caso sin asignación y el destino del catálogo heredado quedan pendientes. No se guardan etiquetas de estado como nombres de personas ni se inventan identificadores de catálogo.
- Resolución: pendiente.

### D-27 — Bloques heredados del listado de Medicina

- Estado: confirmada para el contrato propio de Medicina por el usuario responsable del proyecto.
- Fecha de registro: 2026-12-08.
- Contexto: `datos_generales_atencion` se retiró en 038 y `familiar_declarado` en 041. La respuesta propia de Medicina declara todavía `datosGenerales` y `familiaresDeclarados`. El resumen mínimo ya usa la identificación vigente. El listado real en Neon sigue fallando al intentar leer las tablas retiradas.
- Pregunta para el equipo: ¿se retiran esos dos campos del contrato de Medicina, conservando fotografía histórica y detalle clínico, o se acuerda una fuente y alcance autorizados para mantenerlos?
- Impacto: queda pendiente completar los listados médicos. Evitar llenar los bloques con datos del perfil actual o con respuestas vacías que oculten la falta de una fuente.
- Resolución (2026-12-08): retirar `datosGenerales` y `familiaresDeclarados`. Conservar identidad histórica de `v_identidad_formulario` y detalle de `consulta_medica`. La aprobación no cubre autorización por expediente (D-25).
- Implementación: repositorio, tipo de respuesta, pruebas y README de Medicina. Sin cambios de esquema.

### D-28 — Resumen de hijas e hijos en Psicología de mujeres

- Estado: pendiente de coordinación entre A, B y C.
- Contexto: 041 retiró los contadores capturables y dejó una fotografía histórica y su vista de resumen. React y el registro de formularios todavía reciben los dos campos retirados.
- Pregunta para el equipo: ¿en qué momento se muestra el resumen y con qué proyección autorizada se consulta la fotografía histórica? Confirmar también el comportamiento antes de contar con una fotografía. La vista de 041 distingue esa ausencia de un conteo de cero.
- Impacto: captura y lectura del bloque familiar de Psicología de mujeres. Vincular la resolución a D-25 y conservar la historia existente.
- Resolución: pendiente.

### D-29 — Contrato documental por expediente y área

- Estado: pendiente de coordinación entre A, B y C.
- Contexto: 041 retiró `documento_area.formulario_id` y exige expediente y área. El diseño de 041 vinculaba la firma por `formulario_area.firma_documento_id`. La migración 051 registra la firma por cuenta en la primera confirmación e impide cambiar el vínculo histórico por PDF.
- Integración del 2026-12-09: React y API conservan `formularioId` para identificar el contexto autorizado de la carga. Se guardan el PDF y sus versiones por expediente y área. La descarga comprueba el permiso sobre el documento persistido.
- Pregunta para el equipo: ¿se mantiene `formularioId` como contexto de carga o se aprueba una transición a una solicitud por expediente y área? Confirmar el alcance de consulta de documentos de Guardería cuando la inscripción corresponde a un niño concreto.
- Impacto: DTO, filtros y recorrido de carga y consulta. La autorización debe conservar el ámbito y expediente de D-25. El versionado mantiene el mismo expediente y área conforme a 041.
- Resolución: pendiente para el contrato definitivo y el alcance del listado de Guardería.

### D-30 — Captura de paternidad con identidad compartida

- Estado: pendiente de decisión institucional y coordinación de A, B y C.
- Contexto: D-11 permite un vínculo con datos opcionales. La migración 040 exige `padre_nino.persona_id` y `persona_relacionada.nombre`, y normaliza los demás datos de identidad. Esa persona puede tener vínculos fuera de Guardería.
- Pregunta para el equipo: ¿cómo debe registrarse un vínculo cuando se desconoce el nombre? Confirmar además cuándo se reutiliza una identidad ya existente y quién puede corregirla si tiene otros vínculos.
- Impacto: alta y edición de paternidad, auditoría y proyección de datos compartidos. La consulta normalizada y la separación entre paternidad y permiso de recogida se conservan.
- Resolución: pendiente.

### D-31 — Búsqueda y consulta de madre y niñez en Guardería

- Estado: creación y consulta completa de Ficha Inicial confirmadas por el usuario responsable para todos los roles de Guardería. Pendiente coordinación de implementación.
- Evidencia del usuario: «Guarderia solo deberia poder ver la ficha inicial de cualquier madre buscando por nombre o dpi y la informacion de los ninos asignados a esa madre».
- Interpretación para confirmar: la búsqueda encuentra madres por nombre o DPI/CUI, sin exigir asignación previa de la madre a la cuenta. La consulta se restringe a la ficha inicial y a los niños vinculados a la madre elegida.
- Discrepancia: la matriz vigente distingue personal operativo, coordinación y digitalización. El personal operativo también tiene consulta de responsables y su CUI. La coordinación tiene operaciones de inscripción, fichas y responsables.
- Resolución parcial (2026-12-08): coordinación, personal operativo y digitalización de Guardería pueden crear una Ficha Inicial y consultar todos sus campos. La búsqueda de la madre es por nombre o DPI/CUI. El acceso infantil queda limitado a los niños vinculados con la madre seleccionada.
- Confirmación (2026-12-08, usuario responsable): dentro de Guardería, la confirmación de Ficha Inicial queda reservada a coordinación. Personal operativo y digitalización pueden crear el borrador y consultar la ficha completa.
- Pendientes: precisar los campos infantiles y resolver la consulta de responsables en el nuevo recorrido.
- Dependencias: A debe publicar una búsqueda compatible con Neon y la proyección aprobada. B debe hacer cumplir el acceso por capacidad y limitar los niños al vínculo con la madre seleccionada. La instrucción no resuelve la transición documental de D-29.

### D-32 — Autorización del catálogo de tipos de formularios de área

- Estado: confirmada el 2026-12-30 por el usuario solicitante.
- Fecha de registro: 2026-12-09.
- Evidencia: en Docker local, la cuenta sintética `qa.medico` tiene `consultar:fichas_medicas`, pero `GET /api/v1/tipos-formulario` devolvió 403. El controlador no declara `@SoloSesion` ni `@RequierePermiso`, y `PermisosGuard` rechaza rutas protegidas sin política. Medicina y Psicología necesitan el catálogo para elegir variantes y confirmar si los estados permiten crear.
- Opciones: (a) lectura de metadatos sólo con sesión autenticada; (b) permiso explícito por recurso/área y respuesta limitada a las variantes autorizadas. La opción elegida debe cubrir también las demás áreas consumidoras del endpoint.
- Pregunta al responsable de B: ¿qué política debe usar este endpoint y debe filtrar tipos por las capacidades efectivas de cada cuenta?
- Impacto: sin esa política, el catálogo devuelve 403 y las nuevas fichas clínicas no pueden iniciarse. C no agregará permisos, no abrirá la ruta ni usará catálogos locales para ocultar el rechazo.
- Resolución (2026-12-30, responsable: usuario solicitante): requiere sesión autenticada y filtra los tipos por área usando las capacidades vigentes existentes para crear o gestionar fichas; no se agregan roles ni permisos. Guardería usa también su capacidad `crear:fichas_guarderia`, conforme a la autorización existente de creación.
- Archivos modificados: `docs/DECISIONES_Y_DUDAS.md`, `src/modules/formularios/shared/formulario-shared.controller.ts`, `src/modules/formularios/shared/formulario-shared.service.ts`, `src/modules/formularios/shared/formulario-shared.repository.ts`, `src/modules/formularios/shared/formulario-shared.repository.spec.ts` y `src/modules/formularios/README.md`.

### D-33 — Fotografía de identidad en formularios de área

- Estado: pendiente de confirmación con Admisión (Frente A) y responsables de las áreas.
- Fecha de registro: 2026-12-09.
- Evidencia: la migración 042 retiró `formulario_area.area_id` y `identidad_al_atender` JSONB. El área se deriva de `tipo_formulario.area_id`; la fotografía pasó a columnas individuales (`nombre_atencion`, `documento_identificacion_atencion`, `tipo_documento_atencion`, `fecha_nacimiento_atencion`). La entidad y las lecturas ORM de Legal, Social y Guardería ya mapean el tipo/área del esquema vigente. Sus altas dejan la fotografía sin poblar; llenarla queda bloqueado hasta acordar su fuente.
- Pregunta: ¿la fotografía del borrador debe copiar nombre, tipo/número de documento priorizado y fecha de nacimiento desde la identidad vigente al iniciar la ficha, o esos datos deben capturarse explícitamente en la atención? Confirmar también qué hacer cuando algún dato no existe.
- Impacto: la decisión determina qué datos personales se persisten como fotografía histórica y si existe captura explícita en el contrato. No se tomará identidad del perfil actual ni se asignará tipo documental por inferencia hasta resolverlo; las fichas que exigen identidad no se pueden dar por listas para confirmar.

### D-34 — Reglas de captura señaladas por QA

- Estado: parcialmente confirmada. Registro: 2026-12-21. Las decisiones de captura restantes siguen pendientes.
- Contexto: los informes de QA solicitan selecciones múltiples para violencia, medios, factores de riesgo, agresores, referencias y acciones; D-17 confirma una selección actual por campo de catálogo, incluido tipo de violencia. También proponen texto libre para geografía extranjera, cambios en obligatoriedad y opciones, valores iniciales y restricciones del país emisor de DPI.
- Preguntas: ¿qué campos concretos admiten varias opciones, cuáles son excluyentes y cómo se combina «Otro»? ¿Se modifica D-17? ¿Cómo se captura y valida la geografía extranjera? ¿Cuándo es obligatorio el medio de agresión? ¿Se retira «Otro» de sexo infantil y se limita el emisor de DPI a Guatemala? ¿Se aprueban Guatemala y la fecha actual como valores iniciales modificables?
- Opciones: conservar las reglas confirmadas o aprobar excepciones específicas por campo, con su obligatoriedad y persistencia; para geografía extranjera, texto libre o catálogo, indicando validación y datos requeridos.
- Impacto: contratos, validaciones, catálogos, almacenamiento, reapertura y reportes. Quedan bloqueados los cambios de comportamiento dependientes; pueden investigarse errores y prepararse inventarios y pruebas sin alterar reglas.
- Resolución parcial (2026-12-28; usuario responsable del proyecto, petición explícita en este chat). En Referencia externa, «Ninguna» envía una lista vacía y reemplaza la selección anterior. La lectura de la ficha incluye la marca persistida para recuperar «Ninguna». Implementado en `frontend/src/modules/admission/config/admission-pages.ts`, `frontend/src/modules/admission/api/admission-api.ts`, `frontend/src/modules/admission/pages/AdmissionWizardPage.tsx` y `src/modules/ficha-inicial/repositories/lectura-ficha.repository.ts`.
- Resolución parcial (2026-12-28; usuario responsable del proyecto, petición explícita en este chat). En Nueva ficha inicial, elegir DPI/CUI inicializa su país emisor en Guatemala. Al abrir el formulario, «Fecha de atención» toma la fecha actual de Guatemala. Se registró en `docs/PLANES_TECNICOS.md` para implementación posterior. Sigue abierta la decisión sobre limitar los países emisores disponibles.
- Seguimiento de QA (2026-12-28). El usuario responsable indica que Identificación solo debe pedir los datos de la persona acompañante si en la toma inicial no quedó declarado que llegó sin acompañante. La opción actual «Sin acompañante o pendiente» envía un valor vacío que se omite en el alta. Queda por decidir cómo se registra la ausencia explícita y qué muestra Identificación mientras el dato esté pendiente. La distinción permite aplicar la regla sin tratar los borradores anteriores como si ya tuvieran una declaración. Plan registrado en `docs/PLANES_TECNICOS.md`.
- Resolución parcial (2026-12-28; usuario responsable del proyecto, confirmación explícita en este chat). La Ficha Inicial debe admitir y guardar un municipio de origen de cualquier departamento de Guatemala cuando el municipio pertenezca al departamento seleccionado. Se aprueba retirar la limitación a Quetzaltenango. La implementación local y los casos reproducidos en Jutiapa (Pasaco), Santa Rosa y Petén se registran en `docs/PLANES_TECNICOS.md`; QA queda pendiente.
- Seguimiento de implementación (2026-12-28). La migración nueva 059 amplía el origen geográfico a cualquier departamento de Guatemala y valida la jerarquía completa al insertar o actualizar. La prueba local contra PostgreSQL desechable pasó. El usuario reportó que la aplicó en Neon (`nuevos_horizontes_qa`) a las 21:30, sin errores, y que quedó comprobada. Los objetos y casos revisados no se detallaron; el asistente no ejecutó pruebas ni escrituras en QA. La bitácora está en `docs/HISTORIAL_DOCUMENTAL.md`.
- Resolución parcial (2026-12-29; usuario responsable del proyecto, petición explícita en este chat). En Ficha Inicial, los teléfonos admiten ocho dígitos y los campos DPI/CUI conservan su formato de trece. Salud exige responder gestación o lactancia, enfermedad permanente y discapacidad. La persona agresora permite declarar «Sin documento» y captura el parentesco desde su catálogo. La relación con la persona enlace y el parentesco de acompañante también utilizan el catálogo correspondiente y permiten detallar «Otro». La bandeja de borradores muestra el nombre de la beneficiaria. Implementación local en Admisión, los módulos NestJS de Ficha Inicial y Catálogos, y la migración 060. Ver `docs/VERIFICACION_CALIDAD.md`.
- Resolución parcial (2026-12-29; usuario responsable del proyecto, petición explícita en este chat). Se amplía D-17 para permitir varias selecciones en tipos de violencia, objetos o medios de agresión, orígenes de referencia, referencias internas y referencias externas del apoyo previo. Se permite especificar «Otro» u «Otra» en esos campos salvo en referencias internas. Motivo de consulta sigue con una selección y admite «Otro» con su detalle. En referencias externas «Ninguna» sigue siendo excluyente. Implementación local en Admisión, Ficha Inicial, Reportes y la migración 061. Ver `docs/PLANES_TECNICOS.md` y `docs/VERIFICACION_CALIDAD.md`.
- Resolución parcial (2026-12-29; usuario responsable del proyecto, petición explícita en este chat). Al iniciar una Ficha Inicial con país de origen distinto de Guatemala, departamento y municipio se muestran como «N/A» y se omiten del alta. Guatemala conserva los catálogos requeridos. El país de emisión se rotula para DPI/CUI o pasaporte. «Otro» se elige en el selector de sexo. Identificación muestra los campos de acompañante solo al marcar su casilla y permite retirar un acompañante del borrador conservando la auditoría. Se retira del alta el selector del catálogo obsoleto. Implementación en Admisión, Beneficiarias, Ficha Inicial y la migración 062. La captura de residencia extranjera sigue pendiente.
- Seguimiento (2026-12-29). QA confirmó que el catálogo vigente de parentescos de la persona enlace solo devuelve «Otro». La interfaz ofrece esa opción dentro del combo. Queda por confirmar qué opciones adicionales corresponden a la persona enlace antes de poblar el catálogo.
- Confirmación del usuario responsable (2026-12-29). Persona enlace usa el catálogo general de parentesco y conserva la casilla «Otro». El combo debe ofrecer además opciones regulares. QA solo tiene «Otro». La semilla histórica de ensayo contenía «Madre», «Hija/o» y «Responsable sintético». Queda por aprobar la lista institucional para poblar el catálogo común, que también usan otros módulos. ¿Se aprueban «Madre» e «Hija/o» como lista inicial o se entregará otra lista para la carga?
- Resolución parcial D-34 (2026-12-29, usuario responsable del proyecto). Se aprueban «Madre» e «Hija/o» como opciones iniciales del catálogo general de parentesco. Persona enlace conserva la casilla «Otro» y su detalle. Implementado en `database/migrations/063_opciones_catalogo_parentesco.sql` y cubierto por las pruebas de Admisión.
- Resolución parcial D-34 (2026-12-29, usuario responsable del proyecto). Persona enlace es opcional en Residencia. La casilla «Hay una persona enlace» muestra el nombre, el parentesco, el detalle de «Otro» y los teléfonos. Guardar con la casilla desmarcada después de retirar a la persona enlace vacía los datos de ese contacto. Los borradores con un contacto previo recuperan la casilla marcada. Implementación en el asistente de Admisión y el repositorio de datos estructurados de Ficha Inicial.
