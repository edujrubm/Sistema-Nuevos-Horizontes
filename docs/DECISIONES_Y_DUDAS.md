# Decisiones y dudas del proyecto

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

| Tema | Decisión | Evidencia principal |
| --- | --- | --- |
| Estructura | Monorepo con backend NestJS en `src/` y frontend React/Vite en `frontend/`. | `package.json`, `frontend/package.json` |
| Persistencia | PostgreSQL es la fuente de verdad. Se usa TypeORM y SQL parametrizado cuando la operación compleja lo exige. | `ormconfig.ts`, repositorios y `GUIA_TECNICA.md` |
| API | Prefijo público `/api/v1` y contrato uniforme de errores. | `src/main.ts`, `CONTRATO_ERRORES_API.md` |
| Precisión de identificadores | Los identificadores de BD se tratan como cadenas en el borde API para no perder precisión de `bigint` en JavaScript. | Repositorios compartidos de formularios |
| Datos históricos | No se resuelven flujos mediante borrado físico de cabeceras, detalles o auditoría. | Migraciones y módulos de auditoría |
| Calidad local | El control integrado es `pnpm run check`; las migraciones no se aplican automáticamente al iniciar la API. | `package.json`, `docs/GUIA_TECNICA.md` |

## Dudas abiertas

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
- Evidencia: `docs/GUIA_TECNICA.md`, `database/migrations/manifest.json`, `docs/HISTORIAL_DOCUMENTAL.md` y `scripts/verificar-migraciones.cjs`.

### D-02 — Identidad, sesión y autorización

- Estado: pendiente, prioridad crítica.
- Decisión requerida: proveedor de autenticación, ciclo de sesión, MFA, recuperación, identidad auditada y permisos por rol/área/caso.
- Impacto: las identidades técnicas locales no pueden convertirse en una solución de producción sin este acuerdo.
- Resolución parcial (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): cada profesional tendrá una cuenta individual. El proveedor, sesiones, recuperación y permisos continúan pendientes. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`.
- Resolución parcial (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): cuentas y contraseñas propias administradas por el sistema; los roles otorgan permisos a usuarios en la base de datos. Quedan pendientes la matriz detallada, sesiones, recuperación y controles efectivos. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`.
- Resolución parcial (2026-12-06, responsable: usuario del proyecto, respuestas explícitas en este chat): los roles de digitalización existen únicamente para ayudar a trasladar la base de datos actual al sistema nuevo; no constituyen perfiles permanentes de atención. Su actuación queda limitada a la captura de migración dentro de su función y ámbito y, respecto de correcciones, sólo pueden solicitar las correspondientes a su propia área; no las aprueban ni resuelven. Los digitalizadores pueden confirmar los registros que ellos mismos migraron. Sus cuentas o asignaciones deben exigir una fecha de vencimiento y los registros migrados deben distinguirse de los nuevos, conservando quién realizó la captura y una referencia que permita localizar información adicional en la fuente anterior. En la operación ordinaria, los profesionales de todas las áreas de atención pueden crear y confirmar la Ficha Inicial de una persona.
- Resolución parcial de autoría (2026-12-06, responsable: usuario del proyecto, respuesta explícita en este chat): la ficha creada queda asignada inicialmente a la persona usuaria que la creó, no a toda su área, y cada profesional puede consultar las fichas que realizó. La consulta compartida y la asignación posterior por referencia se precisan en la resolución siguiente. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`.
- Resolución parcial de perfil compartido, referencia y asignación (2026-12-06, responsable: usuario del proyecto, respuestas explícitas en este chat): la búsqueda general muestra información mínima de identificación e incluye el CUI completo, sin enmascararlo, porque es el identificador principal y sus últimos cuatro dígitos corresponden al departamento y municipio de emisión y no individualizan por sí solos. Desde el resultado, todas las áreas de atención pueden abrir el perfil compartido y consultar la información estructurada de la Ficha Inicial para reutilizar los datos ya recopilados y no volver a solicitarlos cuando la persona sea referida. Las cinco narrativas restringidas —detalle del motivo, entrevista inicial, análisis profesional de riesgo, plan de seguridad y observaciones— sólo se muestran cuando existe referencia y asignación efectiva al caso. La referencia permite conocer que existió atención en otra área, pero no concede por sí sola acceso a sus fichas de área, evolución ni documentos; para esos datos se requiere además una asignación o permiso efectivo sobre el caso. Cada área sólo consulta los documentos de su propio ámbito y consultar no concede automáticamente imprimir o descargar. Por defecto, la coordinación del área receptora convierte la referencia en una asignación a un profesional concreto; el mecanismo debe permitir una modificación institucional futura aprobada, no una excepción arbitraria del cliente. Los campos del perfil compartido se enumeran en la resolución de capacidades y perfil. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`.
- Resolución parcial de roles institucionales (2026-12-06, responsable: usuario del proyecto, respuestas explícitas en el texto adjunto y en este chat): Dirección General sólo consulta e imprime el expediente completo y consulta y exporta reportes institucionales; no recibe mutaciones, administración de cuentas ni otras capacidades. Administración General crea, habilita e inhabilita cuentas, restablece acceso y segundo factor, asigna roles y ámbitos, administra categorías aprobadas, consulta auditoría e historial de accesos, inactiva o restaura expedientes con motivo y consulta o exporta reportes institucionales; no obtiene acceso clínico ordinario. La auditoría administrativa presenta normalmente movimientos estructurados. Administración puede revelar el contenido anterior y nuevo sin segundo aprobador, pero debe registrar un motivo obligatorio y la propia consulta queda auditada; este acceso excepcional no concede navegación clínica ordinaria. Secretaría consulta el perfil compartido y puede crear y confirmar Fichas Iniciales, sin evolución ni información especializada salvo asignación adicional. Si una ficha confirmada por Secretaría necesita modificarse, la corrección la realiza una profesional del área de atención mediante el flujo autorizado; Secretaría no corrige directamente fichas confirmadas.
- Resolución parcial de roles compuestos, coordinación y apoyo (2026-12-06, responsable: usuario del proyecto, respuestas explícitas en el texto adjunto de este chat): cada cuenta tiene un rol principal y puede recibir asignaciones adicionales, temporales o permanentes, con ámbito, vigencia, motivo y auditoría; una asignación especializada no se infiere del rol principal. Coordinación consulta fichas y documentos de su área, asigna referencias, aprueba o revoca autorizaciones de corrección, anula o restituye registros de su ámbito con motivo y consulta o exporta reportes del área; las correcciones ordinarias las realiza la profesional autorizada. Una referencia interna solicita apoyo adicional y no transfiere ni revoca la autoría o el acceso previo: pueden coexistir varias asignaciones vigentes y debe conservarse constancia de la referencia y de cada apoyo.
- Resolución parcial de atención infantil (2026-12-06, responsable: usuario del proyecto, respuesta explícita en el texto adjunto de este chat): Personal Médico y Psicología pueden consultar y registrar la información infantil de su especialidad cuando exista referencia y asignación con los permisos correspondientes; la referencia sin asignación no habilita el acceso.
- Resolución parcial de capacidades y perfil (2026-12-06, responsable: usuario del proyecto, respuestas explícitas en el texto adjunto de este chat): consultar, imprimir, descargar, exportar, crear, editar borrador, confirmar, solicitar corrección, corregir con autorización, anular y restituir son capacidades independientes. Imprimir genera la representación imprimible desde el navegador; descargar transfiere directamente un archivo; exportar genera desde la aplicación un reporte en formato XLS. El perfil compartido contiene nombre completo, CUI completo, fecha de nacimiento, identificador y estado del expediente, información estructurada de Ficha Inicial y referencias entre áreas, conservando la restricción de narrativas definida en D-04.
- Resolución parcial de vigencia de Digitalización (2026-12-06, responsable: usuario del proyecto, respuestas explícitas en el texto adjunto y en este chat): Administración General define la duración del rol o asignación de digitalización. Al vencer deja de habilitar captura y todas sus sesiones activas se revocan inmediatamente; puede reasignarse posteriormente para continuar el ingreso de datos históricos o atemporales. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`.
- Avance técnico acotado (2026-12-04): el código existente se sectorizó en repositorios de cuentas, sesiones y autorización, sin cambiar Bearer/JWT, duración, rutas, permisos ni esquema. El usuario solicitó dejar el trabajo faltante indicado para otro compañero. Esto no confirma cookie `HttpOnly`, CSRF, renovación, MFA, recuperación, bloqueo, proveedor ni matriz definitiva; D-02 continúa pendiente.
- Bloqueo de datos de demostración (2026-12-06): la base local disponible no
  contiene roles ni permisos. El inicializador aprobado de once cuentas
  `demo.*` sólo puede asignarlos desde un catálogo existente y no los crea.
  La semilla histórica de Persona 1 no es compatible con el esquema vigente ni
  define los perfiles requeridos. Se requiere que el equipo confirme una semilla
  de roles/permisos para desarrollo o autorice explícitamente su creación antes
  de generar cuentas de inicio de sesión.

### D-03 — Almacenamiento y ciclo de vida de documentos

- Estado: pendiente, prioridad crítica.
- Decisión requerida: proveedor de objetos, credenciales, acceso firmado, antivirus, copias, retención, formatos permitidos y procedimiento de recuperación.
- Impacto: privacidad, disponibilidad y operación de documentos adjuntos.

### D-04 — Reglas completas de formularios

- Estado: parcialmente resuelta.
- Decisión requerida: campos obligatorios por área y variante, repetibilidad, catálogos, flujo de corrección y transiciones autorizadas entre `BORRADOR`, `CONFIRMADO` y `DESCARTADO`.
- Impacto: validación, esquema, interfaces y reportes.
- Resolución parcial (2026-11-26, responsable: Julio Tzicap, petición explícita en el chat): los campos fuente de reportería de ficha inicial pueden quedar vacíos en `BORRADOR`, pero son obligatorios al confirmar. No se registran semanas de gestación. Gestación y lactancia se almacenan como indicadores separados, sin que ambos puedan ser verdaderos. Se autorizan los catálogos y campos estructurados de ficha inicial definidos en `Reportes de administración(2).md` y `Ficha Inicial Actualización.md`; 025 se conserva. Antes de publicación se sustituyó la propuesta local de catálogo genérico por 026 de catálogos explícitos, 027 de tablas/relaciones y 028 de columnas atómicas.
- Resolución parcial adicional (2026-11-28, responsable: Julio Tzicap, petición explícita en el chat): cada beneficiaria registra una sola etnia. Los apoyos dejan de pertenecer a Ficha Inicial y se registran como acciones tipadas en la bitácora `entrada_evolutiva`, conservando texto para describir lo realizado. Se autorizan inicialmente los tipos: Atención Inicial, Área Legal, Área Psicológica, Área de Trabajo Social, Área Médica, Área de Albergue Temporal, Mujeres de Seguimiento, Acciones de Mujeres de Seguimiento, Apoyo a Mujeres en Horario de Turno, Apoyo Telefónico, Apoyo Telefónico en Horario de Turno, Reunión de Discusión de los Procesos, Reuniones con el Grupo Familiar de las Mujeres, Acompañamientos, Reunión de Coordinadoras CAIMU, Reunión con el Equipo de Trabajo, Acciones Administrativas y Estrategia de Intervención. Los tipos y medios de agresión pertenecen a Ficha Inicial, pueden repetirse y no se asocian globalmente con la persona agresora. Duración de agresión es una sola selección: varios días, varios meses, varios años u otro. La Ficha Inicial conserva únicamente la referencia de ingreso; las derivaciones posteriores se registran por área en una bitácora con destino interno o externo y motivo.
- Resolución parcial adicional (2026-11-28, responsable: Julio Tzicap, petición explícita en el chat): los textos narrativos únicos de la Ficha Inicial se conservan en secciones JSONB con acceso restringido: detalle del motivo de visita, entrevista inicial, análisis profesional de riesgo, plan de seguridad y observaciones. El motivo de consulta institucional continúa en su relación estructurada para reportería. El seguimiento no pertenece a la Ficha Inicial: toda acción posterior se registra en la hoja evolutiva del área mediante `entrada_evolutiva`, con tipo de acción, detalle, fecha y responsable.
- Resolución parcial adicional (2026-12-06, responsable: usuario del proyecto, respuesta explícita en este chat): todas las áreas de atención pueden consultar la información estructurada de la Ficha Inicial desde el perfil compartido. Los cinco bloques narrativos restringidos indicados en la resolución anterior requieren referencia al área y asignación efectiva al caso; no se exponen mediante la consulta general. Esta separación permite reutilizar información ya recopilada sin abrir por defecto relatos, análisis de riesgo, planes de seguridad u observaciones. Archivos de decisión actualizados: `docs/DECISIONES_Y_DUDAS.md`; proyecciones de lectura, autorización y pruebas quedan pendientes.
- Persisten pendientes las demás reglas de corrección, repetibilidad y transición no descritas en esta resolución. Archivos previstos: script local de reconstrucción, migraciones de normalización, servicio/repositorio de ficha inicial, evolución e interfaz de admisión.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): la bitácora puede registrar una acción con el expediente y el área aunque todavía no exista un formulario confirmado. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; migración, captura, consulta y pruebas pendientes. La autorización efectiva sigue sujeta a D-02.
- Bloqueo técnico identificado (2026-12-03): `EvolucionService`, el frontend y las pruebas conservan `formularioId`, pero la migración 067 y el esquema consolidado retiraron definitivamente esa columna de `entrada_evolutiva`. La tabla vigente exige `expediente_id`, `area_id` y `tipo_accion_evolutiva_id`, y admite `nino_id` opcional. Antes de adaptar el contrato se debe confirmar si la API recibirá `tipoAccionId` o el código estable del catálogo, y si `formularioId` se elimina inmediatamente o se admite sólo como entrada transitoria para derivar expediente y área sin persistirlo. Quedan bloqueados el POST, el filtro por formulario y la adaptación del frontend; puede continuar únicamente la separación reversible de persistencia sin afirmar compatibilidad funcional.
- Resolución final (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): adoptar el contrato nuevo sin compatibilidad con `formularioId`. La creación recibe `tipoAccionCodigo`, admite `hijoId` opcional, deriva el expediente de la beneficiaria indicada en la ruta y deriva el área del contexto autorizado. El listado deja de filtrar por formulario. Archivos modificados: DTO, servicio, repositorio, entidades, controlador y módulo de Evolución; lectura de Social; consumidor y tipos del frontend; OpenAPI, Postman y pruebas del contrato y de bitácora directa.

### D-05 — Reglas de Social y Albergue

- Estado: pendiente.
- Decisión requerida: riesgos y cierres estructurados de Social, significado/reapertura de `CERRADA`, relación entre Albergue y documentos/formularios, y manejo de eventos históricos migrados.
- Impacto: integridad del expediente y trazabilidad.
- Resolución parcial (2026-12-06, responsable: usuario del proyecto, respuesta explícita en el texto adjunto de este chat): el Trabajador del Albergue puede registrar un nacimiento durante una estancia activa. El cierre definitivo o egreso requiere confirmación de Coordinación de Albergue. Esta confirmación exige adaptar el contrato actual de egreso inmediato a un flujo auditable; no define todavía estados intermedios ni reglas de rechazo o cancelación.

### D-06 — Reportes, impresión y firmas

- Estado: consulta backend confirmada e implementada localmente; exportación confirmada y pendiente de implementación; impresión y firmas pendientes.
- Resolución parcial (2026-12-04, responsable: usuario del proyecto, petición explícita en este chat): el contenido de los 17 bloques y los filtros por año/mes se toma de `Reportes de administración.md`. El consolidado es exclusivo de Administración General. El año es obligatorio y el mes opcional; los cortes se calculan en `America/Guatemala`.
- Resolución posterior de acceso y exportación (2026-12-06, responsable: usuario del proyecto, respuesta explícita en el texto adjunto de este chat): Dirección General y Administración General pueden consultar y exportar los reportes institucionales; esta resolución sustituye la exclusividad anterior de consulta para Administración General. Las coordinaciones consultan y exportan únicamente reportes de su área. Exportar es una capacidad distinta de consultar y genera un archivo XLS desde la aplicación; imprimir y descargar continúan siendo capacidades separadas. La implementación y las pruebas de exportación permanecen pendientes.
- Resolución de edades (2026-12-04, responsable: usuario del proyecto): los rangos no se superponen. Se usan `0–5`, `6–10`, `11–15`, intervalos sucesivos de cinco años y `61 o más`.
- Resolución de catálogos (2026-12-04, responsable: usuario del proyecto): crear una migración nueva con la categoría residencial `MUNICIPIO` y las relaciones de agresor `MUJER` y `DESCONOCIDO`. La adaptación de captura en Ficha Inicial se realizará después y no forma parte de esta entrega.
- Implementación local: `GET /api/v1/reportes/administracion?anio=AAAA&mes=M` devuelve los 17 bloques desde fuentes PostgreSQL normalizadas. La migración 119 incorpora los tres valores faltantes; no se aplicó a un ambiente compartido.
- Decisión pendiente: formato imprimible y tratamiento de firmas físicas o digitales. La compatibilidad técnica exacta del archivo XLS se validará al definir el contrato de exportación.
- Impacto: habilita consulta anual o mensual del consolidado y autoriza su futura exportación según rol, sin conceder por ello descarga de documentos ni impresión.

### D-07 — Despliegue y continuidad operativa

- Estado: pendiente.
- Decisión requerida: proveedor, separación de servicios, dominios/CORS, secretos, health checks, monitoreo, respaldos, RPO/RTO y criterios de carga/aceptación.
- Resolución parcial (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): la pérdida máxima aceptable de información ante una falla es de una hora. La solución de respaldos, su frecuencia efectiva y recuperación permanecen pendientes de implementación y prueba. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`.
- Resolución parcial (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): el servicio de base de datos debe recuperarse en un máximo de una hora. La estrategia, infraestructura y pruebas para lograrlo permanecen pendientes. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`.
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
- Avance acotado del 2026-11-12: Eduardo solicitó explícitamente rehacer Legal por módulo y dejar la rama `legal` preparada para revisión. Sus seis rutas y la variante `LEGAL` del motor común usan repositorios TypeORM; la auditoría y la edad histórica mantienen las excepciones PostgreSQL documentadas. El alcance técnico está centralizado en `docs/GUIA_TECNICA.md` y la evidencia en `docs/VERIFICACION_CALIDAD.md`. Esto no resuelve la migración de las otras áreas ni cambia las decisiones pendientes de producto, autenticación o despliegue.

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
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): los datos de madre y padre se recaban en la ficha de Guardería; cada uno comprende nombre, dirección, DPI y teléfono. El padre se distingue de la persona agresora, aunque puedan ser la misma persona. Archivos al registrar: `docs/DECISIONES_Y_DUDAS.md`; integración y revisión de requisitos pendientes. Se mantiene la distinción biológico/legal previamente aprobada mientras no se acuerde cambiarla.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): conservar los vínculos de padre biológico y legal cuando correspondan a personas distintas. El nombre es obligatorio; dirección, DPI y teléfono pueden no conocerse inicialmente. El DPI debe actualizarse si falta al inicio, principalmente el de la madre. Archivos al registrar: `docs/DECISIONES_Y_DUDAS.md`; captura, reglas de actualización y pruebas pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): cuando no se haya registrado DPI ni otro documento de identificación, mostrar un aviso sin bloquear acciones; aplica a Guardería y a la ficha inicial. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; aviso e integración pendientes.
- Aclaración (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): el nombre del padre debe registrarse y la responsable es obligatoria en la ficha de Guardería. Queda por precisar si la ficha inicial conserva creador sin responsable adicional y el tratamiento de registros históricos de padre sin nombre. Archivos al registrar: `docs/DECISIONES_Y_DUDAS.md`; restricciones pendientes de esa aclaración.
- Resolución parcial adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): el responsable de creación es obligatorio para cada ficha creada, incluidas inicial, atención y seguimiento. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; restricciones y conservación de históricos pendientes de implementación.
- Resolución parcial adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): los registros históricos de padre sin nombre se conservan para revisión sin inventar el dato; exigir nombre para registros nuevos. La base local inspeccionada no contiene registros de padre. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; restricción y pruebas pendientes.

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
- Resolución adicional de autorización (2026-12-06, responsable: usuario del proyecto, respuesta explícita en el texto adjunto de este chat): la Trabajadora de Guardería consulta el CUI completo del responsable para comprobar que la persona que se presenta es la autorizada. Coordinación de área con ámbito Guardería puede crear, editar y confirmar fichas de Guardería y aprobar o revocar sus autorizaciones de corrección. La consulta del CUI no amplía el acceso a otras fichas o datos del expediente.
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
- Pendiente técnico: el esquema actual conserva parte de los catálogos como tablas sin carga institucional; gestación y varios datos de ficha inicial se conservan en `ficha_inicial_seccion.contenido` JSONB; motivo de visita y acciones de seguimiento no tienen catálogo relacional vigente. No se crean tablas, migraciones ni índices hasta definir su mapeo y el contrato de captura/consulta.
- Brechas concretas identificadas el 2026-12-01: los rangos `0 a 5` y `5 a 10` se solapan; falta definir qué ficha representa a una beneficiaria con varias atenciones confirmadas en el mismo período para cada desglose; falta definir si hijas e hijos se cuentan como personas vigentes o como fotografía de la atención; y falta definir si referencias internas/externas cuentan el origen de ingreso, las derivaciones posteriores o ambos conjuntos por separado.
- Brechas de unidad de conteo: confirmar si cada bloque debe sumar beneficiarias distintas, fichas, relaciones, derivaciones o acciones. En particular, “Acciones a mujeres atendidas por primera vez” no indica si cuenta acciones ejecutadas o mujeres distintas, ni cómo se vincula una `entrada_evolutiva` con la primera atención.
- Brechas de clasificación: confirmar si las categorías de área residencial son mutuamente excluyentes; si nacionalidad se normaliza contra `pais` u otro catálogo; y cómo agrupar valores ausentes y “Otra/Otros” sin alterar los totales históricos. Estas decisiones son necesarias para diseñar una fotografía normalizada por ficha y evitar que una actualización del perfil cambie reportes ya cerrados.
- Resolución parcial (2026-12-01, responsable: usuario del proyecto, confirmación explícita en este chat): para los desgloses por beneficiaria se usa la primera ficha confirmada creada en el período; los rangos comienzan con 0–5 y 6–10, seguidos por 11–15 y los rangos sucesivos indicados; el reporte de origen usa `origen_referencia` y las referencias internas y externas posteriores usan `derivacion_area`; las acciones cuentan entradas evolutivas vinculadas explícitamente con la atención correspondiente; nacionalidad usa un catálogo. Cada etnia presente en el catálogo se muestra por separado, incluidas Garífuna y Xinca, sin agruparlas en “Otro”. El área residencial se normaliza. Permanecen abiertas las unidades de conteo y el tratamiento de datos ausentes no especificados en esta resolución.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): una dirección puede pertenecer a varias categorías residenciales simultáneamente, por ejemplo colonia y zona. El modelo y los reportes deben admitir esa multiplicidad. Archivo actualizado al registrar la decisión: `docs/DECISIONES_Y_DUDAS.md`; esquema y pruebas pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): la nacionalidad se identifica usando el catálogo `pais`, en una referencia separada del país de origen. Archivo actualizado al registrar la decisión: `docs/DECISIONES_Y_DUDAS.md`; esquema, captura y pruebas pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): el reporte de procedencia debe ofrecer ambas perspectivas, lugar de origen y residencia al momento de la atención. La categoría residencial «Municipio» cuenta toda residencia con municipio registrado, además de otras categorías aplicables. La nacionalidad continúa capturándose como texto; queda pendiente definir cómo se asocia ese texto al catálogo de países sin inferir equivalencias. Archivos actualizados: `docs/DECISIONES_Y_DUDAS.md`; consultas y captura pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): la persona conserva el texto de nacionalidad y selecciona también su país en el catálogo; no se deduce el país automáticamente del texto. Archivos actualizados al registrar: `docs/DECISIONES_Y_DUDAS.md`; integración y pruebas pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): una residencia puede tener varias categorías distintas, con un único valor vigente por categoría. Archivo actualizado al registrar: `docs/DECISIONES_Y_DUDAS.md`; normalización y pruebas pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): la edad del reporte se calcula al cierre del período consultado; hijas e hijos se cuentan según los registros actuales; y el reporte de acciones cuenta las realizadas durante el período a mujeres cuya primera atención también ocurrió en ese período. La selección de fichas sigue usando su fecha de creación. Archivo actualizado al registrar: `docs/DECISIONES_Y_DUDAS.md`; consultas, definición de tratamiento de registros ausentes y pruebas pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): el reporte de hijas e hijos registrados actualmente cuenta únicamente registros activos. Archivo actualizado al registrar: `docs/DECISIONES_Y_DUDAS.md`; consulta y pruebas pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): el reporte de hijas e hijos presenta por separado las categorías «Otro» y «Sin dato». Archivos al registrar: `docs/DECISIONES_Y_DUDAS.md`; presentación y pruebas pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): las variantes equivalentes de ocupación se normalizan a la categoría correspondiente, por ejemplo «Costurería / modista», conservando los valores históricos originales. Archivos al registrar: `docs/DECISIONES_Y_DUDAS.md`; análisis de equivalencias, implementación y pruebas pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): las entradas evolutivas deben relacionarse con un expediente y una acción concreta. Se debe revisar la información histórica antes de asociar datos no identificados. Archivos al registrar: `docs/DECISIONES_Y_DUDAS.md`; migración, captura y pruebas pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): el expediente es el puente común de ficha inicial, bitácora individual por área, documentos y demás información; no se selecciona una ficha de atención para vincular cada entrada. La ficha inicial tiene responsable de creación; la bitácora es visible para toda su área y cada entrada tiene responsable propia. Esta resolución sustituye la vinculación explícita de cada entrada con una ficha mencionada antes; los criterios de reporte por primera atención permanecen. Archivos al registrar: `docs/DECISIONES_Y_DUDAS.md`; esquema, captura, autorización y pruebas pendientes. D-02 sigue pendiente para autorización efectiva.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): las ocupaciones deben usar categorías explícitas y un campo «Otros»; «Profesional con maestría» resulta ambiguo. No se asignará un significado específico por inferencia. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; tratamiento de valores históricos, catálogo y captura pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): la profesional del área es responsable de capturar las acciones de la bitácora. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; identidad, autorización efectiva y adaptación pendientes, sujetas también a D-02.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): conservar los valores históricos ambiguos de ocupación para revisión, sin asignarles una ocupación. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; conservación, catálogo y captura pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): al seleccionar «Otra» ocupación es obligatorio describir cuál es. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; restricciones y captura pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): las fichas antiguas sin fotografía demográfica se excluyen de los desgloses demográficos; no se inventan datos históricos a partir del perfil actual. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; fuentes y reportes pendientes.
- Resolución parcial adicional (2026-12-01, responsable: usuario del proyecto, respuesta explícita en este chat): en «Acciones a mujeres atendidas por primera vez», primera atención significa la primera ficha confirmada de toda su historia, cuya fecha de creación cae dentro del período; se cuentan las acciones realizadas durante ese período. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; fuente de acciones y pruebas pendientes. Este criterio es distinto de elegir la primera ficha dentro del período para los desgloses generales.

### D-15 — Tabla canónica de ficha inicial en la reconstrucción local

- Estado: confirmada; implementación y validación pendientes.
- Responsable de decidir: equipo de proyecto y responsable del esquema de Ficha Inicial.
- Fecha de registro: 2026-12-01.
- Contexto: la PostgreSQL local contiene `ficha_atencion` como cabecera con clave primaria, columnas normalizadas y relaciones renombradas (`ficha_atencion_seccion`, motivos, riesgos, agresiones y medios). Al mismo tiempo conserva una tabla heredada `ficha_inicial` sin clave primaria. El backend, las entidades, los repositorios y las migraciones 027–029 versionadas continúan usando `ficha_inicial` e `id_ficha_inicial`.
- Decisión requerida: confirmar si `ficha_atencion` sustituye de forma aprobada a `ficha_inicial` y debe incorporarse mediante una migración versionada junto con la adaptación del backend, o si la base local debe reconstruirse conforme al contrato vigente de `ficha_inicial`.
- Opciones consideradas: (1) conservar `ficha_atencion` como modelo canónico y versionar la migración completa, ajustando todas las FK, entidades, repositorios y pruebas; (2) descartar la reconstrucción local no versionada y recrear el esquema desde el DDL y las migraciones vigentes que usan `ficha_inicial`. No se admite mantener ambas cabeceras activas sin un contrato explícito.
- Impacto: claves primarias y foráneas, captura de ficha inicial y seguimientos, auditoría, autorización de modificaciones, reportería, migraciones 027–029, entidades TypeORM, repositorios y pruebas PostgreSQL.
- Evidencia: inspección de solo lectura de la base local `new_horizons`; `src/modules/ficha-inicial/entities/ficha-inicial.entity.ts`; `src/modules/ficha-inicial/repositories/ficha-inicial.repository.ts`; `database/migrations/027_ficha_inicial_tablas_relaciones.sql`; `database/migrations/028_ficha_inicial_columnas_especificas.sql`; `docs/VERIFICACION_CALIDAD.md`.
- Pregunta para el equipo: ¿la cabecera aprobada y canónica será `ficha_atencion` (incluidos registros `INICIAL` y `SEGUIMIENTO`) o debemos reconstruir la base local con `ficha_inicial` como define hoy el repositorio? La corrección permanente del esquema y del backend queda bloqueada hasta recibir esta respuesta.
- Evidencia adicional del 2026-12-01: el documento de trabajo local “Reglas, flujos y tablas — Sistema Nuevos Horizontes” describe `ficha_atencion` como modelo acordado y la base local contiene sus tablas, índices, FK y triggers. El documento no identifica por sí solo al responsable ni sustituye una migración o prueba reproducible; se requiere ratificación explícita antes de marcar la decisión como confirmada.
- Resolución (2026-12-01, responsable: usuario del proyecto, confirmación explícita en este chat): `ficha_atencion` es la cabecera canónica para fichas iniciales y de seguimiento y sustituirá a `ficha_inicial`. Se versionará su evolución y se adaptarán consumidores, conservando el trabajo de auditoría. Las cinco relaciones de ficha usarán baja y reactivación lógica auditada. Archivos actualizados al registrar la decisión: `docs/DECISIONES_Y_DUDAS.md`; migraciones, contratos, repositorios y pruebas quedan pendientes de implementación y verificación.

### D-16 — Vínculo de documentos y derivaciones al expediente

- Estado: confirmada; implementación pendiente.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: documentos y derivaciones dependen actualmente de un formulario de área. El usuario indicó que normalmente se genera primero la ficha de área y que la conexión común debe ser el expediente.
- Decisión requerida: definir si cada documento o derivación puede guardarse con expediente y área sin asociar una ficha de área.
- Opciones: permitir registro directo por expediente y área; o requerir una ficha de área como vínculo obligatorio.
- Impacto: claves, integridad y consultas de `documento_area` y `derivacion_area`; sus cambios quedan bloqueados hasta recibir respuesta.
- Pregunta para el equipo: ¿puede guardarse un documento o derivación sin ficha de área asociada?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): un documento o derivación puede guardarse con expediente y área sin tener una ficha de área asociada. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; diseño, migraciones y pruebas pendientes.

### D-17 — Nivel mínimo de ubicación geográfica

- Estado: confirmada; transformación estructural pendiente.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: los modelos de origen, residencia y fotografía conservan país, departamento y municipio relacionados por jerarquía; los borradores pueden estar incompletos.
- Decisión requerida: determinar si se admite registrar únicamente país o país y departamento cuando no se conoce el municipio.
- Opciones: permitir ubicaciones incompletas; o exigir municipio completo.
- Impacto: normalización geográfica, datos históricos, integridad y captura. La sustitución de estas relaciones queda bloqueada hasta la respuesta.
- Pregunta para el equipo: ¿es válida una ubicación sin municipio conocido?
- Aclaración parcial (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): el municipio se guarda para el área del departamento de Quetzaltenango; si la residencia es de otro país puede quedar incompleta. Se preguntó si esto aplica al origen, qué ocurre en otros departamentos de Guatemala y si el municipio es obligatorio al confirmar. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; diseño geográfico aún bloqueado por estas precisiones.
- Resolución parcial adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): en el lugar de origen sólo se guarda municipio si pertenece al departamento de Quetzaltenango. La residencia debe ser lo más específica posible: en Guatemala se registra municipio también para otros departamentos y en Quetzaltenango es obligatorio al confirmar; para residencia en otro país puede conservarse información incompleta. Se consultó si el municipio de origen en Quetzaltenango es obligatorio al confirmar. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; reglas geográficas y pruebas pendientes.
- Resolución adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): el municipio de origen es obligatorio al confirmar si el origen pertenece al departamento de Quetzaltenango; el municipio de residencia es obligatorio al confirmar para cualquier departamento de Guatemala. En residencia fuera de Guatemala se permite información incompleta. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; migración y pruebas pendientes.
- Pendiente de decisión de esquema: para alcanzar 3FN sin perder ubicaciones parciales, ¿guardar sólo el nivel más específico conocido (municipio, departamento o país) y obtener sus superiores de los catálogos, o conservar los tres campos vinculados? Impacto: datos, restricciones, fotografías, reportes y consumidores; la transformación estructural queda pendiente de la respuesta.
- Resolución adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): guardar sólo el nivel geográfico más específico conocido y obtener los niveles superiores del catálogo. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; diseño de migración, compatibilidad y pruebas pendientes.

### D-18 — Identidad compartida de padres entre hijos

- Estado: confirmada; estructura local para instalaciones vacías implementada; conciliación histórica e integración pendientes.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: `padre_nino` guarda nombre, DPI, teléfono y dirección por niña o niño, lo que puede repetir los datos de una misma persona en varios registros.
- Decisión requerida: si una misma persona de padre debe compartirse entre hijos y si puede tener a la vez vínculos biológico y legal con un mismo hijo.
- Opciones: persona compartida y vínculos por niño, o conservar registros independientes por niño; permitir o no ambos tipos para una misma persona.
- Impacto: normalización, identificación sin DPI, actualización de datos, integridad y tratamiento de registros históricos. El rediseño queda bloqueado hasta la respuesta.
- Pregunta para el equipo: ¿se comparte una persona de padre entre hijos y puede tener ambos tipos de vínculo con uno de ellos?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): compartir una sola persona de padre entre varias hijas o hijos y permitir que esa misma persona tenga los vínculos biológico y legal con el mismo hijo. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; migración y conciliación histórica pendientes.
- Resolución adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): si la misma persona es padre y agresor, comparte identidad y mantiene roles separados. Queda por precisar si la entidad común incluye sólo padres y agresores o todas las personas del sistema. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; diseño, privacidad y conciliación histórica pendientes; no fusionar identidades por inferencia.
- Resolución adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): por ahora la identidad compartida comprende únicamente padres y personas agresoras; no se incorporan beneficiarias, hijas, hijos ni personal en esa entidad. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; migración, control de privacidad y conciliación de identidades históricas pendientes.
- Resolución adicional (2026-12-02, responsable: usuario del proyecto, respuestas explícitas en este chat): unir automáticamente registros existentes con DPI/CUI exactamente igual cuando sus datos no entren en conflicto; si hay discrepancias de nombre u otros datos, detener la unión para revisión. Sin DPI/CUI pueden registrarse varias personas con el mismo nombre sin unirlas automáticamente. Archivo al registrar: `docs/DECISIONES_Y_DUDAS.md`; conciliación, migración y pruebas pendientes.
- Resolución adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): ante identidades con el mismo DPI/CUI y datos contradictorios se migran los demás registros y se deja el grupo afectado pendiente de revisión. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; migración y pruebas pendientes.
- Resolución adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): en agresores históricos, cuando existe el número y falta el tipo de documento, se trata como DPI/CUI para la conciliación. No se consideran DPI/CUI los números identificados como pasaporte u otro documento. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; pruebas y migración pendientes.
- Resolución adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): impedir vínculos duplicados del mismo tipo entre la misma persona y la misma niña o niño, sin impedir que existan ambos tipos, biológico y legal. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; estructura y tratamiento de duplicados históricos pendientes.
- Resolución adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): si al unificar por DPI aparecen registros históricos repetidos de la misma persona, niña o niño y tipo de vínculo, conservar un vínculo y archivar ambos registros originales. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; migración y pruebas pendientes.
- Resolución adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): para registros nuevos, un mismo DPI/CUI identifica una única persona compartida entre los roles de padre y persona agresora; el tratamiento de discrepancias se precisa en la resolución siguiente. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; estructura y pruebas pendientes.
- Resolución adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): si una captura nueva de un DPI/CUI existente discrepa en nombre, teléfono o dirección, rechazar la captura y solicitar su corrección; no guardar una propuesta de cambio. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; validación del flujo de captura pendiente.
- Implementación parcial (2026-12-02): `database/migrations/064_identidad_compartida_vacia.sql`, `database/schema/001_esquema_base.sql`, `test/identidad-compartida.sql` y `scripts/test-identidad-compartida.cjs`. La estructura local exige unicidad por DPI/CUI y vínculo, pero el flujo de captura y la conciliación de bases con datos quedan pendientes.

### D-19 — Relación de la persona agresora con la beneficiaria

- Estado: confirmada e implementada en la base local mediante 061; otras bases deben revisarse antes de actualizarse.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: `agresor.parentesco_id` es global a la persona, mientras `agresores_ficha_atencion.relacion_agresor_id` registra una relación por ficha. Una misma persona podría relacionarse de forma distinta con diferentes mujeres.
- Decisión requerida: definir si la relación debe pertenecer a cada ficha o mantenerse como atributo global.
- Opciones: relación por ficha; o relación global de la persona.
- Impacto: normalización, categorías de reportes y conservación de referencias históricas; no trasladar ni eliminar el campo global hasta resolver.
- Pregunta para el equipo: ¿la relación se registra por ficha de atención?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): la relación de la persona agresora con la beneficiaria se registra por ficha. `061_retirar_parentesco_global_agresor.sql` detiene la actualización si existen valores históricos globales que requieren revisión; se aplicó localmente después de comprobar que no existían.

### D-20 — Esquema base consolidado para instalaciones nuevas

- Estado: confirmada; captura provisional restaurada y verificada, consolidación definitiva pendiente.
- Responsable: usuario del proyecto.
- Fecha de resolución: 2026-12-02.
- Resolución: preparar un esquema base consolidado de PostgreSQL para instalaciones nuevas y conservar las migraciones históricas como referencia y para actualizar bases existentes. Ninguna migración aplicada se modifica ni se vuelve a aplicar sin verificar su estado.
- Vigencia: la conservación individual de 028–119 fue revocada expresamente por D-72 el 2026-12-05. La regla de inmutabilidad continúa para las demás migraciones y para la nueva serie consolidada 028–034.
- Impacto: instalación limpia, trazabilidad, catálogo inicial y comparación del esquema con una reconstrucción mediante migraciones. Archivo actualizado al registrar: `docs/DECISIONES_Y_DUDAS.md`.
- Implementación provisional (2026-12-02): `database/schema/001_esquema_base.sql` y `scripts/test-esquema-base.cjs`; `database/seeds/002_catalogos_iniciales.sql` carga catálogos aprobados por separado y 064 incorpora la estructura de D-18 para instalaciones vacías. Se detectaron diferencias entre la base local y la reconstrucción histórica, pendientes de reconciliar; la integración y otros catálogos siguen pendientes.

### D-21 — Alcance del catálogo de países

- Estado: confirmada e implementada en la base local y el catálogo de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: nacionalidad, origen y residencia usan el catálogo de países; el catálogo inicial sólo contiene Guatemala.
- Decisión requerida: incluir todos los países y territorios de ISO 3166-1 o únicamente países soberanos.
- Opciones: países y territorios ISO 3166-1; sólo países soberanos.
- Impacto: opciones de captura, clasificación demográfica y reportería. La carga internacional queda bloqueada hasta resolver.
- Pregunta para el equipo: ¿incluimos territorios además de países en el catálogo?
- Resolución parcial (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): incluir únicamente países soberanos, no territorios. Debe precisarse el tratamiento de Estados observadores antes de generar el catálogo. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; carga pendiente.
- Precisión solicitada: definir si se usan los 193 miembros de la ONU más la Santa Sede y Palestina, Estados observadores no miembros, o únicamente los 193 miembros. Fuente de la clasificación: https://www.un.org/en/about-us/non-member-states.
- Resolución final (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): usar únicamente los 193 Estados miembros de la ONU. Archivos al registrar: `docs/DECISIONES_Y_DUDAS.md`; catálogo inicial, migración local y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/066_paises_miembros_onu.sql`, `database/seeds/003_paises_miembros_onu.sql` y `scripts/test-esquema-base.cjs`. Se comprobó la conservación de la identidad de Guatemala tanto en el ensayo como en la base local.

### D-22 — Identificación de niñas y niños en entradas evolutivas

- Estado: confirmada e implementada en la base local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: las entradas antiguas pueden identificar una niña o niño a través del formulario; el vínculo directo aprobado identifica expediente y área.
- Decisión requerida: definir si la entrada directa puede identificar opcionalmente una niña o niño del expediente.
- Opciones: admitir el vínculo opcional con integridad respecto al expediente; registrar únicamente expediente y área.
- Impacto: normalización de la bitácora, retirada de su dependencia transitoria del formulario y conservación de información individual.
- Pregunta para el equipo: ¿una entrada evolutiva puede identificar al hijo o hija atendido?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): permitir identificar opcionalmente a la hija o hijo atendido del expediente. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; estructura y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/067_bitacora_expediente_directa.sql`, `test/bitacora-directa.sql`, `scripts/test-bitacora-directa.cjs` y `database/schema/001_esquema_base.sql`. La relación compuesta exige que el hijo pertenezca al expediente. La adaptación de consumidores sigue pendiente.

### D-23 — Autoría de entradas evolutivas

- Estado: confirmada e implementada en la base local; identidad autenticada pendiente.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: `entrada_evolutiva` registra una profesional responsable y una cuenta capturadora; se acordó que la captura corresponde a la profesional del área.
- Decisión requerida: precisar si ambas identidades siempre representan a la misma persona.
- Opciones: exigir que sean la misma profesional; permitir otra cuenta capturadora.
- Impacto: integridad de autoría, auditoría y autorización; el control de igualdad queda bloqueado hasta resolver.
- Pregunta para el equipo: ¿la profesional responsable debe ser siempre la titular de la cuenta que captura?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): la persona responsable del área puede ser distinta de quien realiza una entrada; registrar el usuario que efectivamente la hizo. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; integridad de autoría y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/067_bitacora_expediente_directa.sql` y `test/bitacora-directa.sql` exigen que el capturador coincida con el actor de auditoría al crear y evitan modificar esa autoría. El actor de pruebas todavía no sustituye una identidad autenticada de producción.

### D-24 — Archivo documental en instalaciones nuevas

- Estado: confirmada e implementada para instalaciones nuevas.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: D-13 y la migración histórica 024 conservan los datos del flujo retirado en `archivo_revision_documental`; el esquema base nuevo hereda esa tabla, aunque una instalación nueva no tiene esos datos históricos.
- Decisión requerida: incluir o no el archivo en instalaciones nuevas, manteniendo inalterada la migración histórica 024 y la conservación de información de instalaciones existentes.
- Opciones: omitir la tabla en instalaciones nuevas; mantenerla por compatibilidad histórica.
- Impacto: estructura consolidada y comparación de instalaciones; el cambio queda bloqueado hasta la respuesta.
- Pregunta para el equipo: ¿debe omitirse la tabla de archivo documental en instalaciones nuevas?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): omitir `archivo_revision_documental` del esquema de instalaciones nuevas y conservar la migración histórica 024 sin modificar. Esta resolución no autoriza eliminar el archivo de bases existentes. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; ajuste y pruebas pendientes.
- Implementación (2026-12-02): `database/schema/001_esquema_base.sql` excluye la tabla y `scripts/test-esquema-base.cjs` comprueba su ausencia en la instalación nueva. La tabla y sus dos filas permanecen en la base local anterior; no se modifica 024.

### D-25 — Propiedad de categorías residenciales

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: `residencia` referencia un grupo `area_residencial` que puede ser compartido; sus categorías se guardan en `area_residencial_categoria`. El grupo contiene sólo un identificador y un cambio a sus categorías afecta a todas las residencias vinculadas.
- Decisión requerida: si las categorías son independientes por residencia o si varias residencias pueden compartir un mismo grupo editable.
- Opciones: categorías independientes por residencia; grupo compartido.
- Impacto: cardinalidad, posible eliminación de una tabla intermedia, conservación de cambios auditados y vista residencial; la transformación queda bloqueada hasta la respuesta.
- Pregunta para el equipo: ¿deben pertenecer las categorías a cada residencia independientemente?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): las categorías son independientes por residencia; modificar las de una residencia no debe modificar las de otra. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; transformación y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/068_categorias_por_residencia_vacia.sql`, `database/schema/001_esquema_base.sql`, `scripts/test-categorias-por-residencia.cjs` y `test/categorias-por-residencia.sql`. Se aplicó sólo tras comprobar que los grupos locales estaban vacíos; otras bases con grupos requieren conciliación. Los consumidores anteriores que usaban `area_residencial_id` requieren adaptación fuera del alcance de esta etapa.

### D-26 — Significado del catálogo de agresiones

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: `agresiones` y `ficha_atencion_agresion` existen separadas de `tipo_violencia` y `ficha_atencion_tipo_violencia`; no se identificó una definición institucional que distinga ambas clasificaciones en los documentos examinados.
- Decisión requerida: si el catálogo de agresiones representa un dato distinto del tipo de violencia o si ambos designan el mismo dato.
- Opciones: conservar ambos por significados distintos; unificar el dato si representan lo mismo.
- Impacto: estructura y clasificación de ficha; la retirada o modificación de tablas queda bloqueada hasta conocer la definición y revisar las dependencias.
- Pregunta para el equipo: ¿agresiones y tipos de violencia son dos datos distintos o el mismo?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): agresiones y tipos de violencia son el mismo dato; retirar la estructura que no se use. Se conserva `tipo_violencia` y su relación con la ficha; se revisan los datos y dependencias de la estructura duplicada antes de retirarla. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; cambio y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/069_unificar_tipos_violencia_vacio.sql` retira `agresiones` y `ficha_atencion_agresion` únicamente cuando ambas están vacías. `database/schema/001_esquema_base.sql`, `scripts/test-unificar-tipos-violencia.cjs` y `test/unificar-tipos-violencia.sql` reflejan y verifican la decisión. Las instalaciones con datos requieren conciliación y no se transforman automáticamente.

### D-27 — Alcance del padre en familiares declarados

- Estado: resuelta para la estructura local e implementada.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: `familiar_declarado` admite el vínculo `PADRE` dentro de formularios de área y conserva datos personales propios; `padre_nino` vincula a una persona compartida con niñas y niños. Aún no se conoce si ambos conceptos se refieren al mismo padre o si el primero puede referirse al padre de la beneficiaria.
- Decisión requerida: definir a quién puede referirse `PADRE` en familiares declarados.
- Opciones: padre de la beneficiaria; padre de una niña o niño del expediente; cualquiera según el contexto.
- Impacto: evitar uniones incorrectas y duplicación de identidad; la transformación de `familiar_declarado` queda bloqueada hasta resolver.
- Pregunta para el equipo: ¿el padre declarado puede referirse a la beneficiaria, al menor o a ambos según el caso?
- Aclaración parcial (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): la ficha médica sólo pide el nombre de la persona que ayuda o acompaña durante la cita; no debe inferirse paternidad ni autorización de traslado. Ese dato ya existe en `consulta_medica.nombre_responsable_declarado`. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; continúa pendiente si otras fichas requieren una lista detallada de familiares y, por tanto, si `familiar_declarado` debe conservarse.
- Aclaración adicional (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): Psicología infantil solicita nombres de madre y padre; Psicología para mujeres solicita nombre, edad, religión y ocupación del cónyuge y cantidad, nombres, edades y si viven o fallecieron sus hijas e hijos. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; relaciones y almacenamiento histórico por precisar antes de modificar tablas.
- Implementación (2026-12-02): los nombres familiares se obtienen del expediente mediante `071_vista_familia_psicologia_ninez.sql`; las fotografías de hijas e hijos y los datos de cónyuge se implementan en 073 y 074. `074_conyuge_psicologia_vacio.sql` retira `familiar_declarado` sólo si está vacía; los registros existentes en otros ambientes exigen conciliación.

### D-28 — Valores de género para hijas e hijos

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: el reporte aprobado distingue hija (`F`), hijo (`M`), otro (`O`) y sin dato (`NULL`), pero la columna `nino.genero` admite otros caracteres y el reporte no los clasifica.
- Decisión requerida: si los registros nuevos deben limitarse a esos valores y los códigos históricos distintos deben reservarse para revisión.
- Opciones: restringir valores nuevos y revisar los históricos; permitir otros códigos.
- Impacto: integridad y totales del reporte; la restricción queda bloqueada hasta la respuesta.
- Pregunta para el equipo: ¿se deben restringir los valores nuevos a F, M, O o sin dato?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): aceptar únicamente `F`, `M`, `O` o sin dato en registros nuevos; conservar los códigos históricos desconocidos para revisión. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; restricción y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/070_validar_genero_nino_nuevo.sql`, `database/schema/001_esquema_base.sql`, `scripts/test-validar-genero-nino.cjs` y `test/validar-genero-nino.sql`. La validación rechaza códigos desconocidos nuevos o modificados, permite conservar uno histórico sin alterarlo y admite su corrección.

### D-29 — Hijas e hijos en Psicología para mujeres

- Estado: confirmada e implementada en la base local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: se solicita cantidad, nombres, edades y condición de vida de hijas e hijos; `nino` conserva identidad y fecha de nacimiento, mientras `psicologia_mujer` conserva totales declarados de vivos y fallecidos.
- Decisión requerida: si la lista debe usar los registros del expediente y guardar la condición de vida de cada persona, o si debe ser independiente por ficha.
- Opciones: utilizar registros del expediente; lista independiente por ficha.
- Impacto: duplicación de identidad, integridad de totales y representación histórica. La modificación de tablas queda bloqueada hasta responder.
- Pregunta para el equipo: ¿se utilizan las hijas e hijos del expediente o una lista independiente por ficha?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): usar la información existente de hijas e hijos en el expediente y mostrarla para confirmación. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; estructura y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/073_fotografia_hijos_psicologia.sql`, `test/foto-hijos-psicologia.sql`, `scripts/test-foto-hijos-psicologia.cjs` y `database/schema/001_esquema_base.sql`. La función de confirmación crea una fotografía a partir de los registros activos del expediente.

### D-30 — Padre en Psicología infantil

- Estado: confirmada; vista de datos actuales implementada en la base local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: la ficha solicita un nombre de padre, pero pueden coexistir padre biológico y padre legal diferentes para la misma niña o niño.
- Decisión requerida: si la ficha selecciona uno de los padres registrados, muestra ambos o captura un nombre independiente.
- Opciones: selección; ambos; texto independiente.
- Impacto: relaciones de identidad y conservación de información por ficha; la modificación de tablas queda bloqueada hasta responder.
- Pregunta para el equipo: ¿cómo se selecciona el padre a mostrar en la ficha infantil?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): mostrar ambos padres cuando existan, identificando si cada vínculo es biológico o legal. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; estructura histórica y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/071_vista_familia_psicologia_ninez.sql`, `database/schema/001_esquema_base.sql`, `scripts/test-psicologia-ninez-familia.cjs` y `test/psicologia-ninez-familia.sql`. La vista muestra la madre del expediente y cada padre con su vínculo, usa permisos del invocador y presenta valores actuales; no crea una fotografía histórica.

### D-31 — Datos históricos de hijas e hijos en Psicología

- Estado: confirmada e implementada en la base local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: la ficha de Psicología para mujeres recoge edades y condición de vida de sus hijas e hijos, datos que pueden cambiar después de la atención.
- Decisión requerida: conservar los valores correspondientes al momento de la atención o consultar siempre los datos actuales.
- Opciones: fotografía histórica por atención; datos actuales.
- Impacto: estructura normalizada, reproducción de fichas anteriores y eventual tratamiento de correcciones. La persistencia de estos datos queda bloqueada hasta responder.
- Pregunta para el equipo: ¿debe la ficha anterior conservar la edad y condición de vida observadas en esa atención?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): conservar en la ficha anterior la edad y condición de vida correspondientes al momento de la atención. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; estructura y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/073_fotografia_hijos_psicologia.sql` guarda edad al día de atención y condición de vida en la fotografía; `test/foto-hijos-psicologia.sql` verifica que cambios posteriores no las alteran. Si falta la fecha de nacimiento o condición, no se inventa el dato.

### D-32 — Condición de vida en el expediente

- Estado: confirmada e implementada en la base local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: `nino` no registra si la persona vive o falleció; su columna `activo` indica si el registro está activo y no equivale a condición de vida.
- Decisión requerida: guardar la condición por persona en el expediente o sólo en Psicología.
- Opciones: condición de vida independiente por persona, con dato desconocido; condición sólo por ficha psicológica.
- Impacto: dato maestro, reportes, fotografías y auditoría. La transformación queda bloqueada hasta responder.
- Pregunta para el equipo: ¿dónde se registra si cada hija o hijo vive o falleció?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): registrar por persona la condición de vida «vivo», «fallecido» o «sin dato», independiente del estado activo del registro. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; estructura y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/072_condicion_vida_nino.sql`, `test/condicion-vida-nino.sql` y `scripts/test-condicion-vida-nino.cjs` conservan `NULL` como dato desconocido y verifican la independencia respecto de `activo` y su auditoría.

### D-33 — Cantidades de hijas e hijos en Psicología

- Estado: confirmada e implementada en la base local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: `psicologia_mujer` guarda cantidades declaradas de hijas e hijos vivos y fallecidos; D-29 y D-31 exigen vincular personas del expediente y conservar la condición al momento de la atención.
- Decisión requerida: calcular esos totales a partir de la fotografía o conservar cantidades declaradas separadamente.
- Opciones: cálculo desde los registros fotografiados; mantener cantidades independientes.
- Impacto: normalización, posibilidad de totales discrepantes y preservación histórica. La eliminación de columnas queda bloqueada hasta responder.
- Pregunta para el equipo: ¿las cantidades se calculan desde las personas incluidas en la fotografía?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): calcular las cantidades de hijas e hijos vivos y fallecidos a partir de las personas incluidas en la fotografía de esa atención. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; estructura y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/073_fotografia_hijos_psicologia.sql` reemplaza los totales independientes por `v_psicologia_mujer_hijos_resumen`; detiene la migración si existen totales históricos que requieren conciliación.

### D-34 — Confirmación de hijas e hijos en Psicología

- Estado: confirmada e implementada en la base local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: una lista de fotografía sin filas puede significar que aún no se confirmaron datos o que se confirmó que la mujer no tiene hijas ni hijos.
- Decisión requerida: distinguir o no ambos casos.
- Opciones: distinguir lista pendiente de una confirmada vacía; tratar ambos casos igual.
- Impacto: estructura de captura, validez de los totales y significado histórico de cero. Su implementación queda bloqueada hasta responder.
- Pregunta para el equipo: ¿debe distinguirse una lista aún no confirmada de una confirmada sin hijas ni hijos?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): distinguir una lista aún no confirmada de una lista confirmada sin hijas ni hijos. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; estructura y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/073_fotografia_hijos_psicologia.sql` y `test/foto-hijos-psicologia.sql` distinguen ausencia de fotografía de fotografía confirmada con cero personas.

### D-35 — Registros inactivos en fotografía de Psicología

- Estado: confirmada e implementada en la base local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: las hijas e hijos del expediente tienen estado activo y condición de vida independientes; se debe seleccionar el conjunto que entrará en la fotografía psicológica.
- Decisión requerida: incluir únicamente registros activos o también inactivos.
- Opciones: sólo activos; activos e inactivos.
- Impacto: composición y totales de la fotografía. La selección automática queda bloqueada hasta responder.
- Pregunta para el equipo: ¿deben incluirse los registros inactivos de hijas e hijos?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): incluir únicamente los registros activos; un registro activo puede corresponder a una persona fallecida. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; captura y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/073_fotografia_hijos_psicologia.sql` filtra por estado activo sin confundirlo con condición de vida; `test/foto-hijos-psicologia.sql` cubre ambos casos.

### D-36 — Identidad del cónyuge en Psicología

- Estado: confirmada e implementada en la base local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: la ficha psicológica de mujer requiere datos del cónyuge; la misma persona podría ya tener identidad compartida como padre o agresor.
- Decisión requerida: vincular o no la identidad existente cuando se confirma que es la misma persona.
- Opciones: vínculo a identidad existente; registro independiente.
- Impacto: duplicación, identidad, privacidad y datos del cónyuge; el rediseño queda bloqueado hasta responder.
- Pregunta para el equipo: ¿debe vincularse el cónyuge a la persona ya registrada como padre o agresor?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): si el cónyuge es la misma persona ya registrada como padre o agresor, se vincula a esa identidad existente. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; estructura y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/074_conyuge_psicologia_vacio.sql`, `test/conyuge-psicologia.sql` y `scripts/test-conyuge-psicologia.cjs` admiten el vínculo a una identidad existente de padre o agresor y rechazan nombres contradictorios.

### D-37 — Datos históricos del cónyuge en Psicología

- Estado: confirmada e implementada en la base local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: la ficha psicológica de mujer solicita edad, religión y ocupación del cónyuge, que pueden cambiar después de una atención.
- Decisión requerida: conservar lo declarado al momento de la atención o consultar los datos actuales.
- Opciones: datos históricos por atención; datos actuales.
- Impacto: normalización, correcciones y reproducción de fichas. La estructura del cónyuge queda bloqueada hasta responder.
- Pregunta para el equipo: ¿los datos de cónyuge se conservan como eran durante la atención?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): conservar los datos declarados en el momento de la atención, aunque posteriormente cambien. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; estructura y pruebas pendientes.
- Implementación parcial (2026-12-02): `database/migrations/074_conyuge_psicologia_vacio.sql` guarda nombre, edad y religión de la atención y una referencia provisional de ocupación; `test/conyuge-psicologia.sql` comprueba que un cambio posterior del nombre maestro no altera el nombre guardado. El tratamiento definitivo de ocupación queda pendiente en D-39.
- Implementación final de ocupación (2026-12-02): `database/migrations/075_ocupacion_conyuge_declarada.sql` reemplaza la referencia provisional por texto declarado en la atención; el dato se conserva en la misma fila auditada.

### D-38 — Cantidad de cónyuges en una ficha psicológica

- Estado: confirmada e implementada en la base local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: Psicología para mujeres solicita datos de cónyuge; debe precisarse si una ficha admite una sola persona o varias y si puede carecer de ese dato.
- Decisión requerida: cardinalidad de cónyuges por ficha.
- Opciones: ninguno o uno; varios.
- Impacto: restricciones, estructura de captura y conservación de información; el rediseño queda bloqueado hasta responder.
- Pregunta para el equipo: ¿debe permitirse como máximo un cónyuge por ficha, admitiendo ausencia de dato?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): cada ficha admite ninguno o un cónyuge; si no existe o se desconoce, puede quedar sin registro. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; estructura y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/074_conyuge_psicologia_vacio.sql` mantiene el vínculo opcional y aplica unicidad por ficha; `test/conyuge-psicologia.sql` verifica ausencia permitida y rechazo de duplicados.

### D-39 — Ocupación del cónyuge en Psicología

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: 074 vinculó provisionalmente la ocupación del cónyuge al catálogo `ocupacion`, cuyas etiquetas se definieron para mujeres. El dato debe conservar lo declarado durante la atención.
- Decisión requerida: usar ese catálogo o guardar la ocupación declarada como texto por atención.
- Opciones: texto declarado; mismo catálogo de ocupaciones.
- Impacto: adecuación de etiquetas y preservación histórica; la definición final queda bloqueada hasta responder.
- Pregunta para el equipo: ¿cómo debe registrarse la ocupación del cónyuge?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): registrar la ocupación como texto declarado en la atención. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; transformación y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/075_ocupacion_conyuge_declarada.sql`, `database/schema/001_esquema_base.sql`, `scripts/test-ocupacion-conyuge.cjs` y `test/ocupacion-conyuge-declarada.sql`. Se detiene si hay referencias anteriores que requieran conciliación.

### D-40 — Catálogo de parentescos tras retirar familiares

- Estado: sustituida por D-42; reversión implementada en la base local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: tras retirar `familiar_declarado`, la tabla `parentesco` no tiene relaciones foráneas; en Guardería la relación de responsables se guarda como texto.
- Decisión requerida: conservar el texto libre y retirar el catálogo, o utilizar un catálogo de parentescos.
- Opciones: texto libre sin catálogo; catálogo de parentescos.
- Impacto: estructura de Guardería, catálogos y datos históricos. No retirar ni imponer valores hasta responder.
- Pregunta para el equipo: ¿debe mantenerse texto libre o utilizarse un catálogo de parentescos?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): reutilizar el catálogo `parentesco` para la relación de responsables de Guardería. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; relación y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/076_parentesco_responsable_guarderia.sql`, `database/schema/001_esquema_base.sql`, `scripts/test-parentesco-responsable.cjs` y `test/parentesco-responsable-guarderia.sql` vinculan cada responsable al catálogo. La migración se detiene ante responsables antiguos sin conciliar.

### D-41 — Otros vínculos de responsables de Guardería

- Estado: sustituida por D-42; reversión implementada en la base local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: D-40 vincula los responsables de Guardería al catálogo de parentesco; el vínculo de una persona responsable podría no figurar entre sus opciones.
- Decisión requerida: permitir una opción «Otro» con descripción obligatoria o limitar la selección a las opciones registradas.
- Opciones: «Otro» con descripción; sólo valores existentes del catálogo.
- Impacto: columnas, obligatoriedad y contenido del catálogo; esa parte de la estructura queda bloqueada hasta responder.
- Pregunta para el equipo: ¿debe admitirse «Otro» y exigirse su descripción?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): admitir «Otro» y exigir una descripción del vínculo. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; estructura, catálogo y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/076_parentesco_responsable_guarderia.sql` identifica una única categoría «Otro» y exige detalle no vacío; `database/seeds/002_catalogos_iniciales.sql` la incluye en instalaciones nuevas. No se inventaron las demás opciones del catálogo.

### D-42 — Opciones del catálogo de parentescos

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: el catálogo `parentesco` estaba vacío; D-41 autoriza «Otro», que ya está cargado, pero no define las demás opciones para responsables de Guardería.
- Decisión requerida: enumerar los vínculos concretos que debe contener el catálogo institucional.
- Opciones: lista proporcionada por el equipo; mantener provisionalmente sólo «Otro».
- Impacto: datos de catálogo en la base local y en nuevas instalaciones. No cargar etiquetas no aprobadas.
- Pregunta para el equipo: ¿qué opciones de parentesco, además de «Otro», deben estar disponibles?
- Respuesta parcial (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): incluir parentescos hasta el segundo grado y también tíos; se precisó una lista para evitar omisiones y resolver que los tíos corresponden al tercer grado de consanguinidad. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; lista completa pendiente de confirmación.
- Resolución final (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): mantener el vínculo del responsable de Guardería en un campo libre en lugar de seleccionar opciones de un catálogo. Sustituye D-40 y D-41 para este campo. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; transformación y pruebas pendientes.
- Implementación (2026-12-02): `database/migrations/077_relacion_libre_responsable_guarderia.sql`, `database/schema/001_esquema_base.sql`, `database/seeds/002_catalogos_iniciales.sql`, `scripts/test-relacion-libre-responsable.cjs` y `test/relacion-libre-responsable.sql`. La migración preserva registros anteriores al detenerse cuando requieren conciliación. El catálogo `parentesco` se conserva por ahora y requiere evaluación separada de su uso.

### D-43 — Conservación del catálogo de parentescos

- Estado: confirmada e implementada para instalaciones nuevas.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-02.
- Contexto: tras D-42, el catálogo `parentesco` no está vinculado por claves foráneas a otras tablas, aunque el código expone una consulta del catálogo; la base local conserva un registro de prueba «Otro».
- Decisión requerida: retirar el catálogo de la base nueva o conservarlo para otra función institucional.
- Opciones: retirar de la base nueva; conservar para otra función.
- Impacto: estructura, consulta existente y posible preservación de datos de ambientes anteriores. No retirar el catálogo hasta responder y revisar dependencias.
- Pregunta para el equipo: ¿el catálogo se necesita para otra función o debe retirarse de la base nueva?
- Resolución (2026-12-02, responsable: usuario del proyecto, respuesta explícita en este chat): retirar el catálogo `parentesco` de la base nueva. Esta respuesta no autoriza eliminarlo de la base local existente. Archivo actualizado: `docs/DECISIONES_Y_DUDAS.md`; ajuste y pruebas pendientes.
- Implementación (2026-12-03): `database/schema/001_esquema_base.sql` excluye `parentesco` y `scripts/test-esquema-base.cjs` comprueba su ausencia. La base local existente conserva el catálogo y su registro de prueba; el campo libre no depende de él.

### D-44 — Asociación opcional de documentos y derivaciones con fichas

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: D-16 permite registrar documentos y derivaciones con expediente y área sin ficha. La estructura actual permite también asociarlos a una ficha; la validación de la firma de una ficha utiliza esa asociación.
- Decisión requerida: determinar si, además de pertenecer al expediente y área, pueden asociarse opcionalmente a una ficha de área específica.
- Opciones: conservar la asociación opcional a la ficha; o usar únicamente expediente y área y definir por separado cómo se identifican las firmas de fichas.
- Impacto: diseño definitivo, integridad de los vínculos y validación de firmas; los cambios dependientes quedan bloqueados hasta la respuesta.
- Pregunta para el equipo: ¿un documento o derivación puede señalar opcionalmente una ficha específica además de su expediente y área?
- Resolución (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): las fichas contienen su propia información documental; la subida y el manejo de documentos y las derivaciones se vinculan únicamente al expediente y área. No se conserva una asociación opcional desde esos registros a fichas. Archivos de decisión: `docs/DECISIONES_Y_DUDAS.md`; cambio estructural y pruebas pendientes.
- Implementación (2026-12-03): migraciones `078_derivaciones_expediente_area.sql` y `079_documentos_expediente_area.sql`, aplicadas a la base local, y esquema base actualizado. Se conservan referencias históricas mediante bloqueo preventivo de las migraciones cuando existen registros asociados a fichas que requieren conciliación.

### D-45 — Firma de las fichas de área

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: `formulario_area.firma_documento_id` señala un documento cargado y la validación actual exige que ese documento pertenezca a la ficha. D-44 establece que los documentos se manejan por expediente y área, sin asociación a fichas.
- Decisión requerida: definir si la ficha debe mantener una referencia al documento de su firma, guardado en el expediente y área, o si no debe tener esa referencia.
- Opciones: conservar una referencia desde la ficha al documento de firma del mismo expediente y área; o retirar la referencia y su validación.
- Impacto: integridad de firmas, migración de referencias existentes y estructura de formularios. Esta parte permanece bloqueada hasta la respuesta.
- Pregunta para el equipo: ¿debe una ficha poder señalar el documento que contiene su firma, aunque ese documento se gestione por expediente y área?
- Resolución (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): conservar en la ficha la referencia a su documento de firma; el documento se gestiona en el expediente y área. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; ajuste estructural y pruebas pendientes.
- Implementación (2026-12-03): `079_documentos_expediente_area.sql` conserva la referencia de firma y valida que su documento corresponda al expediente y área de la ficha. Aplicada en la base local; pruebas en `scripts/test-documentos-expediente-area.cjs` y `test/firma-expediente-area.sql`.

### D-46 — Área de Albergue en el catálogo

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: el catálogo `area` incluye cinco áreas y no incluye Albergue. La bitácora y los documentos requieren un área; ya existe una categoría de acción «Área de Albergue Temporal».
- Decisión requerida: confirmar si Albergue debe tener una entrada propia en `area` para sus registros.
- Opciones: agregar Albergue como área; no agregarlo como área independiente.
- Impacto: carga inicial, base local y posibilidad de asociar registros directamente a Albergue.
- Pregunta para el equipo: ¿Albergue Temporal debe ser un área independiente del catálogo?
- Resolución (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): Albergue Temporal es un área independiente. En Albergue no se manejan documentos; existe una bitácora de entradas y salidas ya especificada en el código. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; carga del área pendiente.
- Implementación (2026-12-03): `081_area_albergue_temporal.sql` se aplicó en la base local y el área se añadió a los catálogos iniciales. Según D-48, la restricción de documentos se controlará en la aplicación.

### D-47 — Persona asignada a un movimiento de Albergue

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: `movimiento_albergue.trabajador_asignado` guarda un nombre libre, mientras el sistema utiliza cuentas individuales del personal.
- Decisión requerida: definir si la persona asignada debe ser una cuenta del sistema o si también puede ser alguien externo.
- Opciones: sólo cuenta individual; permitir también personas externas identificadas por texto; conservar únicamente texto.
- Impacto: normalización de identidad, posibilidad de registrar acompañantes externos y migración de datos anteriores. Esta relación permanece sin cambios hasta la respuesta.
- Pregunta para el equipo: ¿quién puede ser la persona asignada a una salida temporal de Albergue?
- Resolución parcial (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): puede ser personal con cuenta o una persona externa. Queda pendiente precisar si puede quedar sin persona asignada y cómo se identifica a una persona externa. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`.
- Resolución final (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): la persona asignada es obligatoria; si es externa basta registrar su nombre. Para personal interno se utiliza su cuenta individual. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; cambio estructural y pruebas pendientes.
- Implementación (2026-12-03): `082_asignacion_movimiento_albergue.sql` exige una cuenta o nombre externo y se detiene ante movimientos históricos pendientes de conciliación. Se aplicó en la base local y se incorporó al esquema consolidado.

### D-48 — Restricción de documentos de Albergue

- Estado: confirmada; implementación de aplicación pendiente.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: D-46 indica que Albergue no maneja documentos. Actualmente `documento_area` acepta cualquier área existente, por lo que la base permite asociarle documentos.
- Decisión requerida: precisar si la base debe impedir expresamente los documentos de Albergue o si la restricción pertenece sólo al flujo de la aplicación.
- Opciones: impedirlo en la base; controlarlo sólo en la aplicación.
- Impacto: integridad estructural y tratamiento de registros existentes; no se crea la restricción hasta la respuesta.
- Pregunta para el equipo: ¿debe la base rechazar los documentos asociados a Albergue Temporal?
- Resolución (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): controlar en la aplicación que Albergue no maneje documentos; no imponer el rechazo en la base de datos. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; adaptación de aplicación pendiente.

### D-49 — Fuente de gestación en períodos de seguimiento

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: D-14 señala que gestación es un dato de la ficha inicial, pero `reporteria_gestacion_periodo` consulta la primera ficha confirmada del período, que puede ser una ficha de seguimiento.
- Decisión requerida: definir qué dato de gestación usar cuando durante el período sólo existe seguimiento y si la ficha inicial no está disponible o confirmada.
- Opciones: usar la ficha inicial confirmada y dejar sin dato cuando falte; usar la ficha del período; otra regla definida por el equipo.
- Impacto: función de reportería, cifras históricas y tratamiento de información faltante; el cambio queda bloqueado hasta la respuesta.
- Pregunta para el equipo: si en el período sólo hay seguimiento, ¿cuál gestación debe contarse y qué ocurre si no hay ficha inicial confirmada?
- Respuesta inicial (2026-12-03, responsable: usuario del proyecto): usar la ficha inicial del período; si no existe, usar una de seguimiento. Sustituida por la corrección posterior.
- Corrección (2026-12-03, responsable: usuario del proyecto): priorizar siempre la ficha más actualizada. Se solicita precisar si se refiere a la fecha de creación o a la última modificación, cómo se determina su pertenencia al período y si aplica sólo a gestación o a todos los desgloses por mujer. El usuario indica también que ciertos reportes se dividen por fichas iniciales y períodos; su alcance exacto requiere definición independiente.
- Resolución final (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): los desgloses usan la ficha confirmada más reciente por fecha de creación dentro del período; no se utiliza la fecha de modificación. Deben diferenciarse los reportes de atención inicial, seguimiento y general. Esta decisión sustituye el criterio anterior de primera ficha del período para desgloses, pero no altera la primera atención histórica utilizada para acciones de primera vez. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; fuentes y pruebas pendientes.
- Implementación (2026-12-03): `083_reporteria_ficha_mas_reciente.sql` incorpora una fuente por tipo, ajusta la fuente general y se aplicó en local. `test/reporteria-ficha-mas-reciente.sql` y `scripts/test-reporteria-ficha-reciente.cjs` comprueban la selección y conservan la primera atención histórica. La integración de estos reportes en la aplicación está pendiente.

### D-50 — Datos variables de la persona agresora

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: la identidad compartida está separada, pero `agresor` conserva edad, ocupación, lugar y horario de trabajo, ingreso y conocimiento de violencia sexual como datos globales de esa persona; la relación con cada ficha está en `agresores_ficha_atencion`.
- Decisión requerida: definir si dichos datos son actuales y compartidos o si deben conservar lo declarado en cada ficha.
- Opciones: datos declarados por ficha; datos actuales globales; distinguir ambos por campo.
- Impacto: normalización, reproducción de información histórica y conciliación de datos. El traslado de esos campos queda bloqueado hasta la respuesta.
- Pregunta para el equipo: ¿esos datos de la persona agresora deben guardarse como eran al llenar cada ficha o sólo como datos actuales compartidos?
- Resolución (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): las fotografías históricas conservan los datos tal como se declararon en cada ficha; al actualizar datos en seguimiento también se actualiza la entidad vigente. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; diseño, migración y pruebas pendientes.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): conservar también el nombre y documento de identificación declarados de la persona agresora en cada fotografía.
- Implementación (2026-12-03): 086 guarda los datos declarados por ficha y se detiene ante relaciones históricas no conciliadas. 087 sincroniza información vigente de la identidad compartida y del agresor desde la ficha confirmada más reciente. Pruebas: `scripts/test-fotografia-agresor.cjs`.

### D-51 — Identidad histórica en formularios de área

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: `formulario_area.identidad_al_atender` guarda un objeto JSON con datos de la mujer o menor al momento de crear el formulario; otros datos actuales se almacenan en beneficiaria o niño.
- Decisión requerida: determinar si el formulario debe conservar los datos de identidad que se mostraban en esa atención cuando posteriormente cambien.
- Opciones: conservar la identidad de la atención; mostrar siempre la identidad actual.
- Impacto: fotografía histórica, contenido de fichas anteriores y normalización del objeto JSON. No se elimina ni sustituye hasta resolverlo.
- Pregunta para el equipo: ¿una ficha de área debe conservar la identidad de la persona tal como se registró en esa atención?
- Resolución (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): conservar en la ficha de área la identidad de la persona tal como se registró al momento de esa atención. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; revisión de campos y diseño pendientes.
- Implementación (2026-12-03): 085 separa los campos históricos y 088 actualiza la vista para leer la identidad de la atención. La migración se detiene ante JSON histórico que requiera conciliación. La captura desde la aplicación queda pendiente.

### D-52 — Actualización de datos actuales de la persona agresora

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: D-50 exige conservar fotografías históricas y actualizar la entidad vigente con seguimientos; pueden faltar datos o capturarse atenciones antiguas con posterioridad.
- Decisión requerida: definir el tratamiento de los datos desconocidos y de seguimientos capturados fuera de orden cronológico.
- Opciones: conservar datos actuales cuando falten y ante seguimientos antiguos; sobrescribirlos; o una combinación definida por el equipo.
- Impacto: captura, conservación de información y actualización de la entidad. La sincronización queda bloqueada hasta la respuesta.
- Pregunta para el equipo: ¿qué ocurre con datos vacíos y seguimientos cuya fecha es anterior al último registrado?
- Resolución parcial (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): un dato desconocido conserva el valor vigente y una captura de seguimiento anterior no sustituye al seguimiento más reciente. Se solicita precisar qué fecha determina el orden, pues la ficha almacena fecha de atención y fecha de creación.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): el orden de los seguimientos se determina por la fecha de creación del registro. Debe precisarse si los borradores actualizan la entidad vigente o sólo las fichas confirmadas.
- Resolución final (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): actualizar los datos vigentes al confirmar la ficha, no durante el borrador. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; sincronización y pruebas pendientes.
- Implementación (2026-12-03): 087 compara fichas confirmadas por fecha de creación y conserva valores anteriores cuando la fotografía no informa un dato. La confirmación, identidad y cambios se realizan en la misma transacción; se probaron borradores, orden inverso y colisiones de DPI.

### D-53 — Campos de identidad histórica de fichas de área

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: D-51 confirma conservar la identidad histórica. El objeto actual captura nombre, documento y fecha de nacimiento además de identificar al sujeto.
- Decisión requerida: confirmar los datos que deben conservarse en cada ficha de área.
- Opciones: nombre, documento y fecha de nacimiento; otra lista proporcionada por el equipo.
- Impacto: estructura y migración del JSON de identidad sin perder datos históricos.
- Pregunta para el equipo: ¿deben conservarse esos tres datos en la identidad histórica de la atención?
- Resolución (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): conservar nombre, documento de identificación y fecha de nacimiento. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; diseño y pruebas pendientes.
- Implementación (2026-12-03): 085, 088 y 091 crean los campos de nombre, documento, tipo y fecha de nacimiento en la atención. Las pruebas comprueban que la identidad vigente pueda cambiar sin alterar la fotografía.

### D-54 — Documento alternativo de identificación

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: `beneficiaria.cui` guarda DPI/CUI, pero el documento alternativo se conserva dentro del JSON de una ficha inicial y se consulta para el aviso de identificación faltante. El JSON narrativo se había aprobado para secciones específicas.
- Decisión requerida: definir si el documento alternativo es un dato vigente de la persona que debe registrarse fuera del JSON y mantenerse históricamente en fichas.
- Opciones: registrar documento vigente de la persona y conservarlo en la fotografía de cada atención; conservarlo sólo en la ficha; otra regla definida por el equipo.
- Impacto: advertencia de documento ausente, identidad actual y fotografías; se evita mover información hasta resolverlo.
- Pregunta para el equipo: ¿el pasaporte u otro documento identifica a la persona de forma vigente, además de conservarse en las fichas históricas?
- Resolución (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): el documento alternativo es un dato vigente de la persona y también se conserva en las fotografías históricas. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; diseño y migración pendientes.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): se prioriza el DPI y puede conservarse un pasaporte que se registró originalmente. Falta concretar si la fotografía conserva todos los documentos o sólo el prioritario de la atención.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): la fotografía histórica conserva solamente el documento usado en la atención. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; diseño y migración pendientes.
- Implementación (2026-12-03): 088 y 089 separan los documentos vigentes y exponen la prioridad del DPI; 091 impide duplicar los campos estructurados en el JSON de identificación. Las migraciones detienen la transformación de datos anteriores no conciliados. La adaptación del backend permanece pendiente.

### D-55 — Actualización de identidad de persona agresora

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: D-50 exige conservar nombre y documento en la fotografía de la persona agresora. La identidad vigente puede compartirse con padres y se identifica por tipo de documento y número.
- Decisión requerida: determinar si un seguimiento también debe actualizar el nombre y documento de la identidad compartida, y cómo manejar discrepancias sin duplicar identidades.
- Opciones: actualizar la identidad compartida al confirmar el seguimiento, sujeto a las reglas de unicidad; conservar la identidad vigente y sólo registrar lo declarado en la fotografía; otra regla.
- Impacto: identidad compartida con padres, documentos y controles de duplicados. La sincronización de identidad queda bloqueada hasta la respuesta.
- Pregunta para el equipo: ¿el nombre y documento declarados en seguimiento deben actualizar también la identidad compartida de la persona?
- Resolución parcial (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): los cambios del seguimiento confirmado actualizan la identidad compartida. Debe aclararse la interacción con la decisión previa de rechazar datos incompatibles para un DPI/CUI existente.
- Resolución final (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): debe poder actualizarse el nombre de una identidad ya identificada, por ejemplo ante una corrección o cambio legal, conservando el DPI. No se autoriza crear una segunda identidad con el mismo DPI/CUI. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; implementación y pruebas pendientes.
- Implementación (2026-12-03): 087 actualiza la identidad compartida al confirmar la fotografía más reciente; el índice único de DPI impide asignar el número de otra identidad y revierte la confirmación conflictiva.

### D-56 — Identidad de responsables adicionales de Guardería

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: `guarderia_responsable` registra nombre, DPI, teléfono y vínculo en cada ficha; un responsable puede ser la misma persona ya identificada como padre o agresor. La identidad compartida aprobada hasta ahora cubre padres y agresores.
- Decisión requerida: determinar si los responsables adicionales deben compartir esa identidad cuando ya exista y si sus datos de autorización conservan la fotografía de la ficha.
- Opciones: compartir identidad y conservar datos históricos por ficha; mantener un registro independiente por ficha; otra regla.
- Impacto: duplicación de identidad, autorización de recogida, fotografías y migración. No se fusionan identidades hasta la respuesta.
- Pregunta para el equipo: ¿un responsable adicional que ya es padre o agresor debe vincularse a esa identidad y conservar los datos declarados en la ficha?
- Resolución (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): vincular al responsable adicional con la identidad existente y conservar en la ficha los datos declarados para la autorización. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; diseño y pruebas pendientes.
- Implementación (2026-12-03): 090 y 092 enlazan por DPI exacto tanto si la identidad existe antes como si se registra después, conservan la fotografía y rechazan discrepancias. Se probaron ambos órdenes y escrituras concurrentes en PostgreSQL local desechable.

### D-57 — Coordinación y autorización de cambios de ficha

- Estado: confirmada; estructura local implementada e integración pendiente.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: `coordinacion_usuario` y `autorizacion_modificacion_ficha` están en la base y tienen pruebas de auditoría, pero no se encontró un consumidor directo en `src`; su origen incluye avances de control de modificaciones.
- Decisión requerida: determinar si la modificación de una ficha confirmada requiere autorización de coordinación o si basta una corrección auditada con motivo.
- Opciones: conservar el flujo de autorización; usar sólo corrección auditada y revisar el retiro de ambas tablas; otra regla.
- Impacto: controles institucionales, permisos, tablas y trabajo de auditoría. No se eliminan tablas mientras la regla esté pendiente.
- Pregunta para el equipo: ¿se necesita autorización de coordinación para modificar una ficha confirmada?
- Resolución (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): conservar el requisito de autorización para modificar fichas confirmadas. La integración con backend se abordará después. Se conservan las tablas de coordinación y autorización; su control efectivo requiere revisión e implementación. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`.
- Brecha identificada (2026-12-03): las tablas de autorización sólo referencian `ficha_atencion` y no hay una comprobación de autorización en los cambios de ficha. Antes de imponerla falta concretar si alcanza las fichas de área y si una autorización permite una única corrección o varias.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): la autorización de coordinación aplica a todas las fichas confirmadas, incluidas las de área, y permite varias correcciones de la misma ficha. Debe precisarse la vigencia y a qué personas cubre la autorización.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): la autorización sólo habilita a la persona solicitante y vence en una fecha determinada. Falta precisar quién fija el vencimiento y si puede revocarse antes.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): el sistema fija el vencimiento con un plazo fijo y coordinación puede revocar antes. Falta definir la duración exacta del plazo.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): el plazo fijo de la autorización es de 24 horas a partir de su aprobación. La coordinación del área de la persona solicitante aprueba cambios de ficha inicial; por ejemplo, la coordinación de Social aprueba la solicitud de una trabajadora de Social.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): en las fichas de área aprueba la coordinación del área de la ficha. Las 24 horas empiezan en el instante de aprobación.
- Brecha adicional (2026-12-03): el esquema actual no impide cambiar el estado de una ficha confirmada a borrador. Es necesario definir si esa transición existe, pues determinaría si las correcciones posteriores siguen exigiendo autorización.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): una ficha confirmada permanece confirmada al corregirse; no vuelve al estado borrador.
- Implementación (2026-12-03): 100 y 101 crean autorizaciones personales para fichas confirmadas y sus detalles, de 24 horas, revocables por la coordinación correspondiente. La aplicación debe establecer identidad confiable, permisos y ejecutar el flujo; la base confía actualmente en el contexto de actor de la conexión y eso no acredita seguridad de producción.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): en fichas de seguimiento aprueba la coordinación del área registradora de la ficha.

### D-58 — Significado del catálogo de estado de estudio

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: `estado_estudio` sólo contiene «Sí» y «No» y está vinculado a `beneficiaria`. `nivel_estudio` es otro catálogo que describe escolaridad. No se encontró una definición confirmada que explique el significado del primero.
- Decisión requerida: determinar qué pregunta representa y si requiere opciones adicionales.
- Opciones: indica si la persona estudia actualmente y basta sí/no/sin dato; expresa otro dato o necesita más opciones.
- Impacto: posible simplificación del catálogo, captura y reportes; no se retira ni cambia la tabla hasta resolverlo.
- Pregunta para el equipo: ¿`estado_estudio` significa que la persona estudia actualmente y son suficientes sí, no o sin dato?
- Resolución (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): indica si la mujer estudia actualmente y no necesita una tabla; debe representarse como atributo booleano, conservando la posibilidad de dato ausente. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; cambio y pruebas pendientes.
- Implementación (2026-12-03): 093 reemplaza el catálogo por `beneficiaria.estudia_actualmente`, con `NULL` para dato ausente; se detiene ante datos históricos o catálogos que requieran conciliación. Prueba: `scripts/test-estudia-actualmente.cjs`.

### D-59 — Estado y catálogo de Albergue

- Estado: confirmada e implementada en la base local y el esquema de instalación.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: `estado_albergue` sólo tiene «Inactivo» en la base local; la estancia ya registra ingreso y egreso y la bitácora registra salidas y retornos. El backend actual consulta el catálogo al egresar.
- Decisión requerida: determinar si el estado debe derivarse de la estancia y sus movimientos o si el catálogo representa estados adicionales.
- Opciones: derivar el estado de las fechas y movimientos y retirar el catálogo tras revisar dependencias; conservar un catálogo con estados definidos por el equipo.
- Impacto: posible sobrenormalización, cierres y consultas de Albergue. No se retira mientras esté pendiente.
- Pregunta para el equipo: ¿el estado de Albergue se obtiene de ingreso, egreso, salidas y retornos o necesita opciones adicionales?
- Resolución (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): calcular el estado a partir de la estancia y sus movimientos; no se necesitan estados adicionales en un catálogo independiente. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; transformación y pruebas pendientes.
- Implementación (2026-12-03): 094 retira el catálogo y el campo redundante y crea `v_estado_estancia_albergue` con estancia abierta y salida pendiente derivadas de los registros. La migración se detiene ante estados históricos que requieran conciliación. El backend necesita adaptación.

### D-60 — Uso de tipo de acompañante en ficha inicial

- Estado: confirmada; estructura local implementada e integración pendiente.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: `beneficiaria.tipo_acompanante_id` referencia un catálogo `tipo_acompanante` que está vacío en la base local. El backend consulta ese catálogo, pero no se identificó una regla confirmada que describa qué debe clasificar; la ficha médica sólo pide el nombre de quien ayuda en la cita.
- Decisión requerida: definir si la ficha inicial necesita clasificar el tipo de acompañante de la mujer y qué opciones representa.
- Opciones: conservar el dato con opciones definidas por el equipo; retirarlo si no corresponde al proceso.
- Impacto: catálogo, ficha inicial y consumidores. No se elimina hasta la respuesta.
- Pregunta para el equipo: ¿se debe registrar el tipo de acompañante de la mujer en la ficha inicial?
- Resolución parcial (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): cuando la persona registrada en ficha inicial es menor de edad, se registra el parentesco de su acompañante y se solicita el DPI de éste. Debe aclararse si se requiere nombre, cómo registrar parentesco y qué hacer si se desconoce el DPI. Archivo de decisión: `docs/DECISIONES_Y_DUDAS.md`; diseño y pruebas pendientes.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): registrar nombre y parentesco seleccionado de un catálogo; el DPI puede faltar inicialmente y debe mostrarse un aviso. Las opciones de parentesco, la obligatoriedad al confirmar y la relación con identidades existentes aún deben precisarse.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): opciones madre, padre, abuela, abuelo, hermana, hermano, tía, tío y Otro; Otro requiere descripción. Para personas menores, nombre y parentesco son obligatorios al confirmar. Si el acompañante ya tiene identidad compartida, se vincula a ella. Debe precisarse la fecha de referencia para determinar la edad y el tratamiento de fecha de nacimiento ausente.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): usar la fecha de atención para calcular la edad y exigir fecha de nacimiento al confirmar. También se contempla un período de gracia después de los 18 años; su duración y obligatoriedad están pendientes de precisión.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): el período de gracia dura un año después de cumplir 18; la profesional decide según el caso y la ficha debe especificar si se considera mayor o menor. Falta precisar la forma de seleccionar esa consideración y si la elección de «menor» exige acompañante.
- Implementación parcial (2026-12-03): 095 crea el acompañante por ficha, el catálogo y el aviso de DPI; la comprobación de edad, clasificación y requisitos al confirmar permanece pendiente de la respuesta sobre el período de gracia.
- Resolución final (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): durante el año posterior a los 18 la profesional selecciona en la ficha si el caso se considera «menor» o «mayor». Durante ese período no se exige acompañante, incluso si se selecciona «menor», porque puede no existir. El formulario web debe destacar que se verifique la información. Para menores de 18 se mantiene la obligatoriedad de nombre y parentesco previamente confirmada; no se exige el DPI para confirmar.
- Corrección posterior (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): también se permite confirmar la ficha de una persona menor de 18 sin acompañante. Cuando existe acompañante, se exige su nombre y parentesco; esta corrección sustituye la obligatoriedad anterior de contar con acompañante.
- Implementación (2026-12-03): 095 y 096 crean la relación, catálogo, identidad compartida, avisos, consideración de edad y comprobaciones al confirmar. El formulario muestra un aviso general de verificación durante el año posterior a los 18. Falta integrar la selección y persistencia de la consideración y los datos de acompañante con el backend; el aviso web no depende todavía del indicador de la base.

### D-61 — Fotografía demográfica durante borrador

- Estado: confirmada; implementación pendiente.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Resolución (respuesta explícita en este chat): puede existir una fotografía demográfica incompleta durante el borrador y completarse al confirmar. Los reportes sólo cuentan fichas confirmadas. Esto permite mover a campos estructurados las descripciones de otra etnia, otro nivel de escolaridad y otra ocupación.
- Implementación parcial (2026-12-03): 099 incorpora las tres descripciones estructuradas, permite ocupación «Otra» incompleta en borrador y exige su descripción al confirmar; conserva el registro de clasificaciones y se detiene ante JSON histórico no conciliado. La validación de todos los demás campos requeridos al confirmar y la integración con el backend siguen pendientes.
- Implementación adicional (2026-12-03): 110, 112, 114 y 115 completan las validaciones demográficas acordadas; 117 copia categorías y discapacidades activas al iniciar seguimiento. La integración con el backend sigue pendiente.

### D-62 — Descripciones múltiples y discapacidad histórica

- Estado: confirmada; implementación pendiente.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Resolución (respuesta explícita en este chat): una ficha puede tener varias descripciones distintas de «Otra» en tipos de violencia, objetos de agresión y situaciones de riesgo. La descripción de otra discapacidad se conserva como fue declarada en cada ficha, independientemente del dato vigente.
- Impacto: relaciones estructuradas, fotografía de discapacidad, conservación de JSON histórico y reportes. Debe evitarse inferir datos anteriores.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto, respuesta explícita en este chat): una descripción registrada por error puede inactivarse conservando su historial y auditoría.
- Implementación (2026-12-03): 102 crea relaciones con integridad hacia la categoría «Otra» y fotografía de discapacidad por atención; conserva registros inactivos, auditoría y autorización de fichas confirmadas. 103 traslada los demás campos «Otro» identificados a sus relaciones estructuradas y mantiene su clasificación; ambas migraciones se detienen ante JSON histórico no conciliado.

### D-63 — Información de agresiones a familiares y apoyos previos

- Estado: confirmada; aplicada en local.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: la interfaz antigua contiene campos sobre agresiones a otros familiares y apoyo previo; las acciones posteriores de la institución se registran en la hoja evolutiva.
- Resolución parcial (2026-12-03, responsable: usuario del proyecto): la agresión a otros familiares se registra como sí o no; si es sí, se especifica a quién y de qué forma. El apoyo se refiere a antecedentes previos; se registra sí o no, lugar, tipo libre y fecha o intervalo de fechas, además de si trae denuncia. La cantidad y el alcance de la denuncia se precisan en la resolución adicional siguiente. Archivos: `database/migrations/104_agresion_familiares_estructurada.sql`, `docs/DECISIONES_Y_DUDAS.md`.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto): por ahora se registra un solo apoyo por ficha y se deja preparada la estructura para permitir más; la denuncia corresponde a cada apoyo. Archivos: `database/migrations/105_apoyo_previo_estructurado.sql`, `docs/DECISIONES_Y_DUDAS.md`.
- Implementación local (2026-12-03): 104 y 105 estructuran los antecedentes, protegen los datos JSON históricos sin conciliar y aplican autorización y auditoría. Backend e interfaz aún necesitan adaptación.

### D-64 — Autoría de eventos de Albergue

- Estado: confirmada.
- Responsable de decidir: usuario del proyecto.
- Fecha de registro: 2026-12-03.
- Contexto: 098 audita quién ejecuta cada escritura de Albergue; `evento_albergue.registrado_por` identifica al usuario declarado del evento, pero la base aún admite que ambos sean diferentes.
- Decisión requerida: determinar si el usuario que registra el evento debe ser siempre la cuenta que ejecuta su captura.
- Opciones: exigir coincidencia al crear el evento; permitir que una cuenta capture en nombre de otra.
- Impacto: atribución de eventos, auditoría y capturas delegadas.
- Pregunta para el equipo: ¿un evento de Albergue debe registrar siempre a la cuenta que efectivamente lo captura?
- Resolución (2026-12-03, responsable: usuario del proyecto): un ingreso, salida temporal, retorno, egreso o nacimiento puede capturarse por otra persona. La cuenta que efectúa la captura se conserva en la auditoría y puede ser distinta de la indicada en el evento. Archivo: `docs/DECISIONES_Y_DUDAS.md`; auditoría existente en `database/migrations/098_auditoria_albergue.sql`.

### D-65 — Campos restantes del formulario inicial

- Estado: confirmada; aplicada en local.
- Responsable de decidir: usuario del proyecto; registro: 2026-12-03.
- Contexto: la interfaz antigua incluye tiempo de embarazo, narraciones de episodio reciente y evaluación, y nombre de quien entrevista. Ya se acordó no guardar semanas de gestación y conservar diversas narraciones.
- Decisión requerida: retirar el tiempo de embarazo o conservarlo como texto; conservar o retirar las dos narraciones; definir si quien entrevista es una cuenta, puede ser externa o siempre es la creadora.
- Impacto: ubicación y conservación de las claves históricas; 109 detiene la migración si requieren conciliación.
- Resolución parcial (2026-12-03, responsable: usuario del proyecto): eliminar tiempo de embarazo; episodio reciente corresponde al análisis de riesgo y evaluación a la entrevista inicial. Quien entrevista es la persona titular de la cuenta creadora de la ficha inicial y debe mostrarse su nombre real. Archivos previstos: migración de secciones y `docs/DECISIONES_Y_DUDAS.md`.

### D-66 — Fotografía completa en confirmación

- Estado: confirmada; aplicada en local.
- Responsable de decidir: usuario del proyecto; registro: 2026-12-03.
- Contexto: D-04 exige datos de reportería al confirmar la ficha inicial y D-61 permite una fotografía incompleta en borrador. Las fichas antiguas sin fotografía no deben reconstruirse ni incluirse en desgloses demográficos.
- Decisión requerida: confirmar si fecha de nacimiento, estado civil, escolaridad, alfabetismo, ocupación, etnia y nacionalidad son exigibles en toda nueva ficha inicial y también en seguimiento.
- Impacto: restricciones de confirmación y conservación de datos históricos.
- Resolución parcial (2026-12-03, responsable: usuario del proyecto): los siete datos enumerados son obligatorios en la ficha inicial nueva. En seguimiento se pueden mantener datos sin cambios para evitar recaptura; se pregunta si deben copiarse de la ficha más reciente o siempre de la inicial. Archivos: `docs/DECISIONES_Y_DUDAS.md`; migración pendiente.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto): los datos para una ficha de seguimiento parten de la ficha confirmada más reciente y pueden actualizarse. Archivo: `docs/DECISIONES_Y_DUDAS.md`; implementación pendiente.
- Resolución final (2026-12-03, responsable: usuario del proyecto): los siete datos son obligatorios también al confirmar seguimiento. 110 y 112 aplicadas en local; 112 ofrece inicialización explícita de la fotografía sin sobrescribir un borrador ya iniciado. La aplicación debe invocar la función al crear el seguimiento.

### D-67 — Referencias de la interfaz antigua

- Estado: confirmada; aplicada en local.
- Responsable de decidir: usuario del proyecto; registro: 2026-12-03.
- Contexto: el formulario antiguo contiene listas de referencias internas y externas; las decisiones aprobadas relacionan las derivaciones con expediente y área.
- Decisión requerida: establecer si las selecciones se manejan exclusivamente como derivaciones del expediente o si también se conservan en la ficha inicial.
- Impacto: destino de las claves JSON, conservación de la fotografía y diferencia entre recomendaciones y derivaciones.
- Aclaración solicitada (2026-12-03): el usuario indica que las referencias se recopilan en la ficha inicial y pide explicar la diferencia; se explicó la conservación por atención frente al historial general del expediente y se consulta la vinculación concreta.
- Resolución parcial (2026-12-03, responsable: usuario del proyecto): las referencias recopiladas se conservan en la fotografía de la ficha para impresión histórica. Se consulta si representan derivaciones realizadas, previstas o ambas antes de relacionarlas con el historial del expediente.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto): las referencias indican áreas o servicios a los que la entrevistadora solicita dirigirse; la externa puede no cumplirse y es documentación, no prueba de ejecución. «Otra» debe especificar el destino. La posibilidad de indicar ninguna y la multiplicidad de destinos «Otra» siguen consultadas.
- Resolución final (2026-12-03, responsable: usuario del proyecto): se permite registrar expresamente «Ninguna» y distinguirla de una pregunta sin responder; una ficha puede contener varios destinos externos «Otra», cada uno especificado. Archivos: `docs/DECISIONES_Y_DUDAS.md` y `database/migrations/113_referencias_ficha_historicas.sql`.
- Implementación local (2026-12-03): 113 guarda las recomendaciones internas y externas en la ficha con su nombre histórico; destinos externos libres admiten varias descripciones y no se registran como derivaciones cumplidas.

### D-68 — Horario y contacto históricos de persona agresora

- Estado: confirmada; aplicada en local.
- Responsable de decidir: usuario del proyecto; registro: 2026-12-03.
- Contexto: la interfaz captura hora inicial y final de trabajo, teléfono y dirección. La fotografía actual tiene un horario de texto, y la identidad compartida conserva contacto vigente.
- Decisión requerida: precisar si el horario histórico se captura como dos horas separadas o texto, y si teléfono y dirección también deben conservarse por ficha.
- Impacto: fotografía histórica, integridad temporal y salida de las claves correspondientes del JSON.
- Resolución parcial (2026-12-03, responsable: usuario del proyecto): teléfono y dirección se conservan por ficha; el horario también debe tener historia, pendiente de precisar si se guarda con dos horas y admite turno nocturno. Archivos: `docs/DECISIONES_Y_DUDAS.md`; migración pendiente.
- Resolución adicional (2026-12-03, responsable: usuario del proyecto): el horario consta de hora de inicio y salida separadas y puede terminar al día siguiente. Archivos: `docs/DECISIONES_Y_DUDAS.md`; migración pendiente.
- Implementación (2026-12-03): 111 aplicada en local conserva contacto y horas por ficha, actualiza datos vigentes al confirmar la ficha más reciente sin borrar datos ausentes y exige conciliar horarios de texto históricos antes de transformar otra base.

### D-69 — Nombre y nacionalidad declarados por atención

- Estado: confirmada; aplicada en local.
- Responsable de decidir: usuario del proyecto; fecha: 2026-12-03.
- Resolución: la fotografía de cada ficha inicial o de seguimiento conserva el nombre de la mujer y el texto de nacionalidad tal como se declararon en esa atención, para poder imprimir documentos históricos aunque cambie el dato vigente. Se conserva también el país de nacionalidad ya aprobado. No se inventan valores para fichas históricas.
- Archivos previstos: `database/migrations/114_identidad_declarada_foto.sql`, pruebas y `docs/DECISIONES_Y_DUDAS.md`.
- Implementación local (2026-12-03): 114 agrega nombre y nacionalidad declarada a la fotografía, los incluye en la inicialización del seguimiento y no rellena fichas antiguas sin datos.

### D-70 — Origen y residencia en fotografía confirmada

- Estado: confirmada; aplicada en local.
- Responsable de decidir: usuario del proyecto; fecha: 2026-12-03.
- Resolución: la ficha nueva requiere origen y residencia en su fotografía al confirmar, con al menos el país y las reglas de municipio ya aprobadas. No se inventan datos históricos. Archivos previstos: `database/migrations/115_foto_origen_residencia_y_otros.sql` y pruebas.

### D-71 — Descripciones demográficas «Otra»

- Estado: confirmada; aplicada en local.
- Responsable de decidir: usuario del proyecto; fecha: 2026-12-03.
- Resolución: al seleccionar «Otra» etnia u «Otros» escolaridad se exige la descripción al confirmar. La ocupación «Otra» ya tiene la misma regla. Archivo previsto: `database/migrations/115_foto_origen_residencia_y_otros.sql` y pruebas.

### D-72 — Compactación de migraciones de reconstrucción 028–119

- Estado: confirmada e implementada localmente.
- Responsable de decidir: usuario del proyecto; fecha de resolución: 2026-12-05.
- Contexto: se solicita reducir las 92 migraciones 028–119 uniendo archivos con funciones similares para facilitar su aplicación. D-20 y la guía técnica ordenan conservar las migraciones históricas para actualizar instalaciones existentes y prohíben modificar migraciones aplicadas; varias decisiones 028–118 constan como aplicadas en la base local. Para instalaciones nuevas ya existe `database/schema/001_esquema_base.sql`, mientras que la migración 119 todavía no se ha aplicado a un ambiente compartido.
- Decisión requerida: definir si la compactación sustituirá definitivamente la historia 028–119 en todos los ambientes, o si será una serie consolidada exclusiva para bases vacías mientras los SQL históricos permanecen inmutables para actualizaciones.
- Opciones: (1) conservar 028–119 y usar/verificar el esquema base para instalaciones nuevas; (2) crear una serie consolidada paralela, con identificadores propios y prohibición de ejecutarla sobre ambientes que ya tengan migraciones históricas; (3) reemplazar y retirar los archivos históricos, lo cual revoca expresamente D-20 y requiere inventario de todos los ambientes, estrategia de equivalencias y aceptación de pérdida de granularidad de despliegue.
- Impacto: manifiesto y hashes, registro de migraciones por ambiente, pruebas que reconstruyen estados intermedios, scripts de ensayo, actualizaciones existentes, esquema base y trazabilidad de las decisiones 028–119.
- Resolución: se autoriza reemplazar y retirar definitivamente las 92 migraciones 028–119, revocando para ese tramo la conservación individual indicada en D-20. La serie activa queda reducida a siete archivos 028–034 agrupados por responsabilidad; no se conserva una serie paralela aplicable.
- Trazabilidad: `manifest.json` versión 2 conserva nombre y SHA-256 de los 92 componentes dentro de su consolidado. El verificador reconoce como equivalente una serie histórica únicamente cuando están presentes todos los componentes del grupo y rechaza estados parciales.
- Implementación: los siete consolidados conservan el orden SQL y las transacciones de sus componentes para no alterar conciliaciones ni protecciones. Una base PostgreSQL local desechable aplicó 003–027 y luego 028–034 correctamente. Los ambientes que ya tengan 028–119 no deben ejecutar nuevamente 028–034; deben registrar la equivalencia completa y verificar su esquema.
