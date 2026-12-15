# Integración de módulos

Esta guía sustituye informes de integración por área. Describe convenciones
vigentes, no una entrega concreta. El detalle de cada publicación se registra
en `HISTORIAL_DOCUMENTAL.md` y el cambio efectivo se verifica en Git.

## Consolidación institucional — 2026-12-07

- [x] Directorio principal en `main` con seguimiento de `origin/main`. El merge pendiente apuntaba a `88ce2a4`, ancestro de `5526d5c`. Se cerró sin crear un merge obsoleto.
- [x] El estado anterior quedó en `respaldo/fase0-merge-autenticacion-20261207` (`9d4c66b3`). El segundo padre conserva el índice y el tercero los 37 archivos sin seguimiento. El stash previo de integración sigue disponible.
- [x] Parte de los archivos locales de Seguridad coincide con main. Las copias de pruebas que difieren y la implementación local de correcciones de Ficha Inicial requieren reconciliación puntual. La propuesta original compara con tablas de ficha previas a 038 y no se incorporó en bloque.
- [x] Protección de sesión en Beneficiarias y Ficha Inicial, con el guard existente. Los errores internos incluyen método y plantilla de ruta para correlación.
- [ ] P0. Verificar autorización efectiva por expediente, ámbito, autoría, estado y vigencia. La autenticación de entrada y las 210 capacidades estáticas no acreditan los controles de acceso por caso.
- [ ] P1. Adaptar contratos de Beneficiarias y Ficha Inicial al esquema consolidado. Las referencias a `ficha_inicial`, `beneficiaria.cui`, `estado_estudio` y `tipo_acompanante` requieren revisar persistencia y contratos de interfaz. No reaplicar migraciones históricas para recuperar esos nombres.
- [x] Proyecto Neon aislado instalado y login/perfil/logout verificados con 22 roles sintéticos. La matriz administrativa de prueba se comportó según lo esperado.
- [ ] P1. Cotejar los resultados de Legal, Social y Guardería y completar los recorridos de interfaz por rol en Neon aislado.
- [ ] Cerrar los requisitos institucionales pendientes de D-02, D-03 y D-07 antes de solicitar publicación o despliegue.

## Frente C — dependencias para integrar los módulos

### Continuidad en `refactorizacion/modulos-atencion`

El merge `fe883eb` integró `origin/main` en `27b6450` sobre el trabajo de Atención en `05b16cd`. Para continuar en la rama, usa estos contratos y los límites de verificación indicados abajo.

| Área | Qué se adaptó a Admisión y Seguridad | Qué se mantuvo de Atención |
| --- | --- | --- |
| Autorización y formularios | Los guardias globales exigen sesión y deniegan rutas sin política. Las operaciones habilitadas pueden usar `@SoloSesion()` cuando el servicio o repositorio aplica su política de acceso, o `@RequierePermiso()` para exigir una capacidad explícita. Los listados autorizados aplican el filtro antes de contar y paginar. D-24 permite a Coordinación consultar fichas confirmadas de su área, incluidas las de otros autores o de expedientes sin asignación personal. La firma de confirmación se registra por cuenta según 051. | Los adaptadores y validadores de cada área siguen registrados en el motor común. Se conservan el control por versión, la revisión antes de confirmar y la recuperación del borrador si falla la recarga. |
| Medicina y Psicología | Los historiales React usan paginación incremental con `useInfiniteQuery`. El historial específico de Medicina incorpora `firmadoPorUsuarioId` y `firmadoEn` como metadatos de firma. | Medicina lee la identidad al atender de `v_identidad_formulario` y el detalle de `consulta_medica`. D-27 retira `datosGenerales` y `familiaresDeclarados`. Las pantallas de ambos módulos conservan la captura y bloquean un nuevo envío mientras se comprueba una escritura de resultado incierto. |
| Legal y Trabajo Social | Los listados de fichas de Legal, referencias y Social delegan en `FormularioSharedService.listarPagina` con el identificador de la cuenta autenticada. El detalle de referencia usa `consultarPorTipo`. Legal incorpora la derivación interna con área de destino conforme a 050. | Se conservan los editores y validadores de cada área, así como sus flujos de guardado, revisión y descarte. El resumen Social conserva su lectura interna de Evolución por expediente y área. La ruta pública del resumen sigue pendiente de autorización. |
| Guardería | El selector distingue el acceso al historial de la posibilidad de inscribir mediante `puedeInscribir`. El listado de fichas usa `listarHistorialGuarderia`. Padres y responsables reciben identidad autenticada y el repositorio aplica el ámbito correspondiente. La confirmación incorpora la validación de responsables y excepciones de 052 y 053. | El cliente coteja el niño inscrito, el expediente y el tipo `GUARDERIA` al listar fichas. La paternidad se lee con `persona_relacionada`. La recuperación de padres y responsables consulta el registro vigente antes de repetir una escritura incierta. El guardado de responsables conserva auditoría y versión de ficha. |
| Albergue | El egreso exige `confirmar_egreso:estancias_albergue` y asignación vigente al expediente en el ámbito de Albergue. En la transacción se verifica el estado de la estancia, se cierran las estancias infantiles abiertas y se registra el evento con la cuenta autenticada. | Se conserva el bloqueo del egreso con una salida temporal pendiente y la distinción entre ingreso, salida temporal, retorno y egreso. Tras un egreso sin respuesta, React vuelve a consultar la estancia antes de permitir otra confirmación. |
| Documentos | `formularioId` identifica el contexto autorizado de carga. El PDF y sus versiones se guardan por expediente y área. La descarga autoriza el documento persistido y usa `apiRequest` para enviar la sesión y validar el tipo de contenido. La carga multipart sigue usando XMLHttpRequest para informar el progreso. | Se conservan la comprobación de tamaño e integridad del archivo, los permisos privados de archivos nuevos y la consulta documental ante una carga o anulación sin respuesta. Un 401 de una solicitud anterior conserva una sesión renovada. |

#### Puntos de entrada para continuar

- **Autorización de área.** Revisar `FormularioSharedService`, `FormularioSharedRepository` y los guardias de Seguridad antes de cambiar un listado, detalle o escritura. Probar con una cuenta del ámbito autorizado y otra fuera de ámbito. Para D-24, comparar confirmadas de distintas autorías con borradores y revisar los totales de la página.
- **Identidad y búsqueda.** Resolver el área desde el tipo persistido y conservar los identificadores como cadenas. La búsqueda de coincidencias de Admisión ya consulta `documento_identificacion_beneficiaria` para el DPI/CUI y exige `consultar:perfil_compartido`. Queda por verificar el recorrido de ingreso a Albergue desde React con la cuenta y el esquema de destino. El HTTP 500 observado antes del merge corresponde al mapeo anterior de `beneficiaria.cui`.
- **Rutas pendientes.** Los historiales específicos de Medicina, el resumen de Social y las rutas públicas de Evolución siguen sujetos a la política de denegación por defecto donde falte autorización. Consultar D-25 para contexto y correcciones, D-28 para la proyección familiar de Psicología, D-29 para el contrato de Documentos y D-30/D-31 para paternidad e integración de Guardería con Admisión.
- **Datos y pruebas.** Las migraciones 047–057 llegaron con `main` y mantienen su contenido. Verificar el manifiesto y el estado del ambiente conforme a D-01. El control integrado, las pruebas de PDF y los ensayos desechables de Admisión, Guardería y DPI aprobaron. Los ensayos de Albergue, responsables de Guardería e historiales de Medicina en Neon quedaron omitidos. Consultar [el registro de verificación del merge](VERIFICACION_CALIDAD.md#integración-local-de-main-en-módulos-de-atención--2026-12-09).

### Área del formulario tras 042

La persistencia obtiene el área por `formulario_area.tipo → tipo_formulario.codigo → tipo_formulario.area_id → area.id_area`. En Neon aislado se comprobó en solo lectura la resolución para Legal, Referencia Legal, Guardería, Psicología de mujeres y niñez y Social. La consulta de formularios sin tipo o área válida devolvió cero filas.

| Consumidor | Adaptación de persistencia |
| --- | --- |
| Motor común | Derivar área en la proyección y los filtros. Revisar inserción y copias de cabecera para que dejen de escribir la columna retirada. |
| Legal y Referencia Legal | Ambos listados fallaron en refactor de pruebas por `form.area_id`. Las columnas de detalle coinciden con sus entidades. Se comprobó la relación por tipo y el cálculo histórico de edad de `v_identidad_formulario`. Adaptar repositorios conservando esa proyección y aplicar el alcance de lectura por caso acordado con B antes de habilitar los listados. |
| Guardería | El listado de niñez ya paginó correctamente con una selección explícita. Adaptar el listado de fichas y los demás consumidores que hidratan la cabecera completa, incluidos el área por tipo y el reemplazo de `identidad_al_atender`. Conservar el filtro del expediente y la inscripción vigente. |
| Documentos | Usar expediente y área del documento, según 041. Resolver el área de la carga desde el tipo de la ficha de contexto. La firma se registra por cuenta según 051. La transición de `formularioId` del contrato público queda en D-29. |

El cambio de persistencia debe probarse en conjunto antes de modificar el mapeo compartido. La relación por tipo identifica el área del registro; la autorización de la cuenta sigue requiriendo el contrato de D-25.

### Equivalencias de esquema revisadas en Docker local — 2026-12-13

Alcance: inspección de metadatos del esquema `new_horizons` en el Docker local de pruebas (`nh_frente_c_demo`). Se consultaron tablas, columnas, vistas y relaciones; no se leyeron filas institucionales ni se ejecutaron escrituras, DDL o migraciones. Estos hallazgos no certifican el esquema de Neon ni otro ambiente.

| Objeto o dato retirado / requerido | Equivalente vigente encontrado | Resultado y límite |
| --- | --- | --- |
| `formulario_area.area_id` | `formulario_area.tipo → tipo_formulario.codigo → tipo_formulario.area_id` | Equivalencia funcional para derivar el área. No volver a consultar ni escribir `formulario_area.area_id`. |
| `entrada_evolutiva.formulario_id` | `entrada_evolutiva.expediente_id`, `area_id` y, cuando corresponde, `nino_id`; `v_hoja_evolutiva` conserva `formulario_id` como `NULL` de compatibilidad | No existe vínculo directo equivalente con una ficha. El contexto permite ubicar expediente/área/sujeto, pero no identificar una ficha concreta. D-25 bloquea decidir el contrato público; `origen_id` no debe tratarse como `formulario_id`. |
| `documento_area.formulario_id` | `documento_area.expediente_id` y `area_id`; el registro conserva metadatos y clave del objeto | No existe relación directa equivalente con una ficha. El contexto de carga y el alcance del listado de Guardería siguen en D-29. La clave en BD tampoco sustituye el almacenamiento privado de archivos requerido por D-03. |
| Tabla `estado_albergue` y FK `activos_albergue.estado_albergue_id` | Fechas de ingreso/egreso y vista `v_estado_estancia_albergue`, que deriva estancia abierta y salida temporal pendiente de movimientos | No hay catálogo equivalente. La vista sirve como estado derivado por estancia; no reemplaza un catálogo para clientes de `/albergue/estados`. D-26 mantiene pendiente ese contrato y el caso de salida sin persona asignada. |
| Contadores capturables de hijas/hijos en Psicología de mujeres | Tablas de fotografía histórica de hijas/hijos y `v_psicologia_mujer_hijos_resumen` | No hay columnas equivalentes para conservar los totales reportados manualmente. La vista resume una fotografía tomada al confirmar y distingue que no haya fotografía; no debe presentarse como el mismo dato. D-28 debe resolver su exposición y captura. |
| Historial de familiares declarados retirado | `persona_relacionada` y vínculos como `padre_nino` / `v_psicologia_ninez_familia` | No hay equivalente histórico de una declaración familiar asociada a la atención. Los vínculos representan relaciones vigentes; no reconstruyen lo declarado en una ficha pasada. No poblar el bloque retirado desde esas relaciones. |
| `identidad_al_atender` como JSON | Columnas de fotografía en `formulario_area` y proyección `v_identidad_formulario` | Existe almacenamiento/proyección de identidad histórica, pero la fuente y el momento de captura no quedan resueltos por el esquema. D-33 bloquea completar ese flujo por inferencia. |
| Paternidad con persona sin nombre conocido | `padre_nino.persona_id → persona_relacionada.id`; `persona_relacionada.nombre` es obligatorio | No existe representación equivalente de persona anónima en este modelo. No insertar etiquetas ficticias como nombre; D-30 requiere decisión institucional. |

No se hicieron cambios en la BD. Antes de adaptar código dependiente, contrastar nuevamente estos objetos con el esquema del ambiente destino mediante una inspección de solo lectura. Los casos sin equivalente directo permanecen registrados aquí junto con sus decisiones pendientes; no se propone una migración por inferencia.


Inventario inicial del 2026-12-08, previo al merge. La tabla de continuidad anterior describe qué cambió desde este inventario. La matriz aprobada está en `database/seeds/003_matriz_permisos_aprobada.sql`. Las capacidades de pantalla deben provenir del contexto efectivo de Seguridad.

| Módulo y pantallas | Rutas y persistencia observadas | Acceso y dependencia | Estado |
| --- | --- | --- | --- |
| Medicina, clínica de mujeres y niñez | `/v1/medicina/beneficiarias/:id/fichas`, `/v1/medicina/hijos/:id/fichas` y motor de formularios. La identificación histórica y el capturista se alinearon con el esquema. Los listados propios ya usan el contrato aprobado en D-27. | Profesional con capacidad de fichas médicas; coordinación con ámbito; perfil de A y caso/niñez de B. | BLOQUEADO POR DEPENDENCIA |
| Psicología, clínica de mujeres y niñez | Variantes `PSICOLOGIA_MUJER` y `PSICOLOGIA_NINEZ` sobre el motor compartido. Revisar área, cabecera histórica y autoría. | Profesional con capacidad psicológica y coordinación con ámbito. B debe garantizar aislamiento del detalle. | BLOQUEADO POR DEPENDENCIA |
| Legal, fichas y referencias | `/v1/legal/beneficiarias/:id/fichas`, referencias de Legal y adaptador del motor común. Revisar consultas de CUI, tipo y área declarada en el catálogo. | Abogado y coordinación en ámbito. Gestión de referencias según la matriz y alcance efectivo de B. | BLOQUEADO POR DEPENDENCIA |
| Social, listado, editor y resumen | `/v1/trabajo-social/beneficiarias/:id/{fichas,resumen}` y motor común. La consulta de entradas recientes y el CUI enmascarado del resumen ya funcionan en el repositorio. | Capacidad de fichas sociales y ámbito; no inferir riesgo. Resumen de riesgo pendiente de recuperar cuando su consulta esté protegida y sea compatible. | BLOQUEADO POR DEPENDENCIA |
| Guardería, perfiles, fichas y representantes | `/v1/guarderia/beneficiarias/:id/hijos`, `/v1/guarderia/hijos/:id/fichas` y controladores de padres/responsables. La lectura de paternidad usa `persona_relacionada`; escritura y autorización institucional pendientes. | Coordinación según matriz; trabajadora con lectura del representante asignado y los campos aprobados. Paternidad y autorización de recogida son relaciones independientes. | BLOQUEADO POR DEPENDENCIA |
| Albergue, estancias y movimientos | `/v1/albergue`: ingresos, salidas, retornos, egreso, nacimientos, historial y catálogos. Ingreso, dos clases de asignación, retorno y egreso comprobados en Neon aislado. Pendientes en D-26 y en la autorización por estancia. | Trabajador con estancia asignada; coordinación con sus operaciones, incluido egreso. La matriz no asigna documentos a Albergue. | NO LISTO |
| Documentos, listados y PDF | `/v1/beneficiarias/:id/documentos` y `/v1/documentos/:id` con sus subrutas. Sesión exigida; autorización documental y persistencia por expediente y área. | B debe separar consultar, descargar y anular por expediente y área. E debe resolver almacenamiento privado y recuperación con D-03. | BLOQUEADO POR DEPENDENCIA |
| Hoja evolutiva y correcciones | `/v1/beneficiarias/:id/hoja-evolutiva`, edición y revisiones. La lectura interna Social se alinea con `expediente_id` y `area_id`; las rutas públicas aún usan `formulario_id`. | B debe resolver la autorización dinámica y personal de corrección. Pasar identidad autenticada y registrar auditoría en la transacción. | BLOQUEADO POR DEPENDENCIA |

**Contrato solicitado a A.** Resolver beneficiaria, expediente y niño dentro del mismo contexto autorizado. Publicar una proyección del perfil compartido y un acceso separado a la identidad histórica de atención. Confirmar qué datos quedan visibles en cada módulo y cómo se distinguen borradores, fichas confirmadas y descartadas con 046.

**Contrato solicitado a B.** Evaluar operación y recurso con contexto autenticado, área, expediente, asignación o referencia, autoría, vigencia y estado. Para correcciones, comprobar titular, registro, alcance, vigencia y revocación dentro de la escritura auditada. Resolver la separación de consulta, descarga, impresión y exportación con los códigos aprobados. No exponer campos sensibles a usuarios que solo consulten el perfil compartido.

**P0 pendiente.** Verificar qué cuenta puede operar sobre cada expediente y área en las rutas habilitadas. Incluir accesos por URL directa, listados con datos de otros ámbitos, cambios de estado y correcciones con autorización vigente.

### Fuentes vigentes de datos generales para Medicina

En refactor de pruebas, `v_identidad_formulario` es la fuente histórica por formulario para nombre, documento, fecha de nacimiento y edad al atender. El repositorio de Medicina ya la consume. `consulta_medica` enlaza el detalle clínico por `formulario_id`.

La tabla más parecida a la retirada `datos_generales_atencion` es `ficha_atencion_foto_demografica`. Conserva escolaridad, ocupación, estado civil y geografía mediante `ficha_atencion_id`; el recorrido desde una ficha médica sólo coincide por expediente y requiere una regla aprobada para elegir la fotografía. `beneficiaria` y `residencia` ofrecen campos vigentes, con otra semántica temporal. No se encontró una fuente histórica por consulta médica que reemplace el bloque completo ni una tabla de familiares médicos equivalente: los vínculos vigentes están separados por finalidad. D-27 aprobó retirar ambos campos del contrato.

### Carga documental y firma por cuenta

La carga de Social y Guardería conserva `formularioId` como contexto autorizado. El PDF y sus versiones se guardan por expediente y área, conforme a 041. La migración 051 registra la firma con la cuenta autenticada al confirmar la ficha. D-29 mantiene abiertos el contrato definitivo de carga y el alcance de consulta de Guardería según niño e inscripción.

### Pendientes del Frente C que requieren otros frentes

D-31 confirma búsqueda de madre por nombre o DPI/CUI, alta y consulta de Ficha Inicial completa para coordinación, personal operativo y digitalización de Guardería. A debe ofrecer la búsqueda y lectura de Admisión en Neon. B debe conciliar la matriz de creación y consulta y proteger la relación entre la madre y los niños devueltos. En Guardería sólo coordinación puede confirmar. El recorrido de aceptación debe verificar alta y lectura completa para las tres cuentas de prueba, confirmación admitida para coordinación y rechazada para las otras dos, y consulta infantil restringida a la madre seleccionada.

**Punto de integración con B.** `BeneficiariaAmbitoGuard` lee `params.id` como beneficiaria y `AmbitoGuard` requiere un parámetro de expediente y un área explícita. Ambos cotejan asignación vigente. Refactor de pruebas contiene las columnas de `asignacion_expediente` que ambos consultan. En las rutas que reciben ficha, documento, entrada evolutiva o estancia, B y C necesitan acordar la resolución del expediente y área desde el registro. Para correcciones existe `autorizacion_modificacion_ficha` con solicitante, formulario, vencimiento y revocación. Sigue pendiente integrar esa verificación en la misma escritura auditada y comprobar el alcance por rol.

| Dependencia | Trabajo pendiente |
| --- | --- |
| A · Admisión | Verificar `buscar-coincidencias` en el recorrido de ingreso de Albergue. Publicar el contexto de beneficiaria, expediente, niñez e identidad histórica. Validar la inscripción de Guardería con ese contexto y acordar la captura de paternidad sin nombre y la corrección de una identidad compartida (D-30). |
| A y C · Modelo clínico | Acordar la proyección de la fotografía histórica de hijas e hijos para Psicología de mujeres (D-28) y la fuente/captura de identidad histórica en formularios de área (D-33). |
| B · Seguridad | Verificar permisos reales por operación, área, expediente, asignación, campos y vigencia. Incluye estancia asignada en Albergue, datos clínicos de Medicina y Psicología, representantes de Guardería, consulta y descarga independientes de PDF, revisiones de Evolución y la política de `GET /v1/tipos-formulario` (D-32). Completar las pruebas por rol y URL directa una vez publicado el contrato D-25. |
| A, B y C · Contratos | Recuperar el resumen de Social con alcance efectivo. Acordar la transición de `formularioId` y el alcance de Guardería para Documentos (D-29). Resolver D-25: Evolución ya no persiste `formulario_id`; sus rutas aún lo filtran y lo exigen, y consultan también `formulario_area.area_id`, retirada por 042. Alinear las rutas con el origen por expediente/área/sujeto, actor autenticado, acción vigente y permisos de Seguridad. Coordinar el mapeo compartido de formularios para conservar los contratos de Legal, Guardería y las demás áreas. |
| B y C · Correcciones | Integrar solicitudes, resolución, vigencia, revocación y auditoría transaccional de autorizaciones personales, restringidas al registro y expediente correspondientes. |
| E · Operación | Definir y probar almacenamiento privado, enlaces temporales y recuperación de PDF (D-03). Conciliar el historial de 045/046 y sostener los escenarios sintéticos de integración en Neon. |
| F · Integración | Completar el control integrado después de incorporar A/B, con recorridos desde React hasta Neon y una matriz comprobada de accesos efectivos. |



#### Campos de confirmación de Psicología

- D-04 remite al documento aprobado de campos. Referencia, antecedentes, historia familiar, criterios diagnósticos, evaluación multiaxial, plan y observaciones se mapean al detalle de ambas variantes. El examen mental tiene doce campos en su entidad propia. Niñez añade el detalle prenatal, psicomotriz, esfínteres, lenguaje, sueño y personalidad. Los seguimientos dependientes de una respuesta se validan sólo cuando la pregunta aplica.
- La identidad histórica aporta nombre, documento, nacimiento y edad calculada. La vista familiar infantil aporta vínculo e identidad de madre y padre, pero no su edad u ocupación. Queda por acordar la fuente de los datos generales restantes y el alcance de la convivencia declarada.
- La 041 retiró ambos contadores de hijos de `psicologia_mujer`. La API ahora rechaza esos dos campos con errores `DATOS_INVALIDOS` por campo antes de construir SQL de detalle; D-28 sigue pendiente para acordar su fuente y persistencia. La interfaz conserva temporalmente esos controles y presenta el error devuelto, por lo que esos valores no se pueden guardar hasta resolver el mapeo.
- Las notas evolutivas no tienen columna en el detalle de Psicología. Acordar con Evolución si la confirmación depende de una nota existente; la firma ya corresponde a la cuenta que confirma. La confirmación permanece cerrada hasta completar este mapeo.

La salida sin persona asignada y el destino del catálogo heredado de Albergue (D-26) requieren una decisión institucional específica.

## Base común

Los módulos de área comparten el transporte HTTP, contrato de errores,
adaptadores de formularios, componentes visuales y mecanismos de auditoría y
versión. Cada módulo conserva sus rutas, repositorios y casos de uso; no debe
importar servicios, repositorios o hooks internos de otra área para reutilizar
una función.

Las lecturas y escrituras simples usan TypeORM conforme a `GUIA_TECNICA.md`.
Las transacciones que cambian cabecera, detalle y auditoría mantienen el mismo
`EntityManager`. Las confirmaciones no sobrescriben borradores abiertos y la
interfaz invalida sólo las consultas necesarias.

## Módulos de área integrados

| Área | Backend | Frontend | Integración y límites |
| --- | --- | --- | --- |
| Social | `src/modules/formularios/social/` | `frontend/src/modules/social/` | Ficha, listado, resumen y borradores usan módulo propio. La hoja evolutiva y riesgos estructurados siguen sujetos a decisiones D-04 y D-05. |
| Legal | `src/modules/formularios/legal/` | `frontend/src/modules/legal/` | Mantiene su variante y contratos del motor de formularios. No debe asumir campos ni estados de otras áreas. |
| Guardería | `src/modules/formularios/guarderia/` | `frontend/src/modules/guarderia/` | Incluye responsables autorizados y paternidad sólo conforme a decisiones registradas. No deducir autorización por parentesco. |

## Base de datos

Las migraciones `015_guarderia_responsables.sql` y `016_padre_nino.sql` forman
parte del repositorio. Su presencia no acredita su ejecución: antes de un
despliegue, revisar respaldo, orden, estado real del ambiente y las decisiones
D-01 y D-04. Nunca activar `synchronize` ni `migrationsRun` para integrar un
módulo.

## Proceso de integración

1. Actualizar la rama desde `main` y comprobar contratos, migraciones y pruebas afectadas.
2. Ejecutar `pnpm run check` y las pruebas de PostgreSQL pertinentes con datos sintéticos.
3. Revisar que no se incluyan secretos, datos reales, dependencias instaladas,
   compilados, ambientes ni bases de ensayo.
4. Confirmar que las decisiones pendientes continúan explícitas y que no se
   presenta una prueba local como despliegue productivo.
5. Registrar la entrega y su push en `HISTORIAL_DOCUMENTAL.md`; no crear un
   informe por módulo ni por pull request.

## Entrega de Albergue y Documentos — 2026-11-18

Base: main 1bf827f. Las ramas normales albergue y documentos incluyen un mismo commit de saneamiento mecánico: import duplicado de Evolución, conflictos del lockfile y expectativas de pruebas de Albergue que no coincidían con las etiquetas/DTO ya existentes. El lockfile conserva exactamente las versiones e integridades del lado Updated upstream; no se modifican package.json ni reglas de Evolución.

Cada rama añade sólo los repositorios, entidades y frontend de su dominio. No depende de la reconstrucción de la otra. El ejecutor de áreas incorpora las pruebas de arquitectura presentes en la rama. No hay DDL nuevo, modificación de migraciones ni sincronización automática. No se publica el paquete visual de Legal/Social/Guardería. No copiar test-results, dependencias, entornos o bases de ensayo al repositorio.

Antes de fusionar revisar la base común y los consumidores; tras squash/rebase volver a comprobar los diffs restantes. No equiparar aprobación de PR con disponibilidad de autenticación o almacenamiento productivos (D-02 y D-03). D-13 está resuelta: los PDFs no requieren aprobación y quedan vigentes tras una carga válida.

### Retiro del flujo de aprobación documental — 2026-11-18

El cambio de aplicación se entrega únicamente en documentos. Albergue recibe sólo la actualización de estas guías para no conservar una duda ya resuelta. No hay migración ni cambio en las fichas de las áreas. El filtro VIGENTE usa ausencia de anulación; ANULADO usa su presencia. El API ya no publica campos de revisión como estado de trabajo ni ofrece BORRADOR como filtro de PDF. Los consumidores internos y las pruebas se actualizan juntos. Las columnas de revisión quedan como compatibilidad histórica de la BD, sin automatizar una aprobación ficticia.

### Depuración del flujo retirado — 2026-11-24

La entidad de Documentos ya no depende de columnas de aprobación. La presentación
publica sólo campos expresos del contrato y mantiene fuera del API los metadatos
históricos, con o sin 024 aplicada. La migración 024 mueve revisión y catálogo a un
archivo histórico; no modifica versiones, PDFs, formulario ni auditoría. Mantener
el respaldo hasta validar integridad del archivo y regresión documental. No se
cambian autenticación ni los módulos de compañeros. La propuesta experimental de
laboratorio se elimina; no se instala ni se sustituye por nuevas reglas de negocio.

### Inventario unificado y sustitución del PR 36 — 2026-11-24

Esta entrega reemplaza la propuesta separada del PR 36. Incluye el main actual:
los SQL de Seguridad se mantienen en su orden previo y se renumeran junto con los
otros scripts para evitar colisiones. manifest.json es la referencia vigente.
No cambia el SQL ejecutable histórico ni el código de Seguridad, Niños o Admisión.

Antes de publicar en un ambiente existente, el encargado compara sus nombres/hash
aplicados y los objetos reales. No ejecutar el directorio completo ni considerar
un nombre nuevo como pendiente si equivale a uno aplicado. 024 es el único DDL
nuevo: se respalda, revisa y ejecuta una sola vez en ventana autorizada. El código
nuevo se probó atendiendo la misma consulta HTTP antes y después de esa migración.
La actualización conservó todos los datos operativos y su auditoría; se comparó
su esquema final con una instalación nueva, incluidas restricciones y funciones.
