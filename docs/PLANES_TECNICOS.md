# Planificación técnica y estado de módulos

Este documento concentra planes de reconstrucción y estado técnico de módulos.
No crear planes, inventarios ni cierres por área; actualizar la fila aplicable
y registrar la publicación en `HISTORIAL_DOCUMENTAL.md`.

## Plan de arreglos de los informes de QA — 2026-12-28

Alcance: informe del grupo 4 y revisión por roles del 10 al 19 de diciembre. La clasificación y la evidencia de cada caso están en `VERIFICACION_CALIDAD.md`. Los rechazos de carga de PDF son esperados mientras la función esté indisponible y quedan fuera de esta ronda.

Avance 2026-12-28: el arreglo 1 quedó implementado y verificado en local con ambos rechazos geográficos y un control de confirmación válido. La evidencia está en `VERIFICACION_CALIDAD.md`.

Verificación HTTP del arreglo 1 en QA, 2026-12-28: Newman obtuvo 409 con el campo correcto para ambos municipios faltantes y 201 con firma para el control válido. Se usó la API local conectada a PostgreSQL de QA y se verificó la reversión del ensayo. Los identificadores constan en `VERIFICACION_CALIDAD.md`.

Avance 2026-12-28: el arreglo 2 quedó implementado y verificado en React con un primer guardado fallido, una actualización fallida y la reapertura después de un guardado exitoso. La evidencia y el alcance de la prueba están en `VERIFICACION_CALIDAD.md`.

Avance 2026-12-31: el cierre manual limpia la sesión y abre el ingreso aunque la revocación siga en curso. Al reingresar, la cuenta abre su pantalla principal autorizada. Con el frontend local y la API conectada a QA, Coordinación de Guardería volvió a Beneficiarias y Secretaría recuperó el mismo borrador tras simular el vencimiento del cliente. Las pruebas automatizadas también cubren un 401 pendiente de la sesión anterior. Queda el control en el frontend desplegado.

Avance 2026-12-28: se verificó el filtro de accesos del arreglo 4 para Administración y Secretaría, con comprobación HTTP local de los 403 de Administración. El perfil y los controles de captura reflejan las capacidades disponibles. Los alcances dinámicos quedan sujetos a la API y a su revalidación por caso en QA. Las demás correcciones de presentación de la fila 4 siguen pendientes.

Resolución parcial D-02, 2026-12-28: el token de acceso y la sesión persistida vencen a las 24 horas del inicio de sesión, sin extensión por actividad. El frontend no detecta inactividad ni utiliza el refresh token. Las pruebas dirigidas y la compilación local pasaron; queda validar en QA desplegado.

Avance local 2026-12-28: quedaron implementados los arreglos 6–8 y los cuatro ajustes de Admisión descritos abajo. Las pruebas frontend dirigidas (29), la compilación y la integración de PostgreSQL desechable pasaron. El usuario reportó que aplicó la migración 059 en Neon (`nuevos_horizontes_qa`) el 2026-12-28 a las 21:30, sin errores, y que quedó comprobada. El asistente no ejecutó pruebas ni escrituras en QA; faltan los detalles de los objetos y casos verificados.

### 1. Correcciones de Ficha Inicial

| Orden | Frente propuesto | Arreglo | Criterio de cierre |
| --- | --- | --- | --- |
| 1 | A, Ficha Inicial | En confirmación, orientar a Residencia si falta municipio en Guatemala y a Identificación si falta municipio de origen en Quetzaltenango. Conservar la validación de PostgreSQL. Distinguir el motivo geográfico del conflicto de estado general según el contrato de errores. | Probar cada combinación inválida y una válida. La interfaz señala el campo correspondiente, el rechazo conserva el borrador y la versión, y el control válido confirma la ficha. Residencia cuenta con una solicitud HTTP correlacionada en QA y origen se verificó en el servicio conectado a QA. |
| 2 | A, captura | Hacer que «Guardada» refleje los datos persistidos. Distinguir un primer guardado fallido de un intento fallido de actualizar una sección guardada y conservar los cambios en pantalla. | Tras un rechazo, la interfaz indica que los cambios están pendientes. Tras un guardado exitoso y una reapertura, coincide con los datos persistidos. El defecto se reprodujo en un ensayo aislado de React. |
| 3 | B con A, sesión | Corregir el estado de React cuando vence localmente la credencial y la siguiente operación recibe 401. Mostrar la necesidad de iniciar sesión de nuevo y comprobar la recuperación del último borrador guardado. La renovación y la duración institucional se tratan según D-02. | Probar vencimiento local y un 401 de una solicitud anterior mientras existe una sesión vigente. El encabezado y el aviso reflejan la sesión actual, y la reapertura recupera lo guardado. El fallo de aviso se reprodujo en un ensayo aislado. |
| 4 | A, B, C y D, interfaz | Aplicar capacidades efectivas para ocultar menús, pestañas y acciones inaccesibles. Revalidar Administración y Beneficiarias. Alinear asteriscos con validaciones vigentes, límite de 13 dígitos en entradas DPI/CUI, textos de Familia, estados de lista vacía y formato de fecha de MINGOB. | Verificar roles permitidos y denegados, incluidos accesos directos con autorización en servidor. Revisar que el límite numérico no afecte la búsqueda por nombre y que el formato MINGOB conserve el día. |
| 5 | A, B y C, mensajes de estado | Revisar los 409 esperados en edición, descarte, reactivación, inactivación, responsables y referencias legales. Priorizar mensajes que permitan distinguir expediente inactivo, registro ya en el estado solicitado o ficha fuera de borrador. | Usar los casos como controles por operación y estado. El mensaje se ajusta al contrato y al alcance autorizado de consulta. |
| 6 | A, alta de Ficha Inicial · D-34 | Permitir guardar el municipio de origen en cualquier departamento de Guatemala. Preparar una migración nueva para sustituir la limitación de `validar_municipio_origen()` a Quetzaltenango y conservar la validación de pertenencia al departamento seleccionado. | Con `qa.secretaria`, repetir Pasaco, Jutiapa (incidente `SOL-18a5e854-6b1e-4442-8645-b7f4f208af36`, reproducción `SOL-af71c5a3-f599-4362-82a0-b56698f4d9bd`), Santa María Ixhuatán, Santa Rosa, y El Chal, Petén. Esperar HTTP 201 y recuperar el municipio correcto al reabrir el borrador. Mantener el control válido en Quetzaltenango y verificar que se rechace un municipio de otro departamento. |
| 7 | A, Datos y salud | Alinear los valores que envía el selector demográfico al editar un borrador. Al modificar una opción, el asistente debe enviar la etiqueta y el identificador correspondiente al contrato. | Reabrir una ficha ficticia con «Soltera», seleccionar «Divorciada», guardar y verificar que al reabrir conserve «Divorciada» y su ID. Repetir con etnia, ocupación y escolaridad, que también cargan etiqueta e ID. |
| 8 | A, Identificación | Retirar del paso «Lugar de nacimiento» y omitir `identificacion.lugarNacimiento` al guardar con el contrato vigente. Mostrar el origen geográfico y el país de nacionalidad ya capturados en el alta para evitar pedirlos otra vez. | Con `qa.secretaria`, crear un borrador ficticio, guardar Identificación y reabrir. Debe guardarse sin el 400 de `lugarNacimiento` y recuperar el origen y el país de nacionalidad. D-02 conserva «Nacionalidad declarada» como dato independiente de «País de nacionalidad». |
| 9 | A, alta de Ficha Inicial | Identificar el DPI/CUI en el aviso de duplicado. Detalle de error `cui` implementado localmente. | Repetir con `qa.secretaria` y un DPI/CUI sintético ya registrado. Debe responder 409 `REGISTRO_DUPLICADO`, indicar el campo y conservar el registro existente. |
| 10 | A, Identificación | Usar el catálogo `parentesco_acompanante` y mostrar el campo de detalle al elegir «Otro». El selector y el detalle están implementados localmente. | Elegir un parentesco del catálogo, guardar y recuperar la selección al reabrir. Un valor fuera del catálogo debe recibir el error en ese campo. La declaración de ausencia y la visibilidad del bloque de acompañamiento se siguen en D-34. |
| 11 | A, Ficha Inicial | Limitar teléfonos a ocho dígitos, exigir las tres respuestas de Salud, mostrar el nombre en Borradores y habilitar «Sin documento» y «Otro» en los casos aprobados. El usuario reportó que la migración 060 se aplicó en Neon QA sin errores el 2026-12-29. | Repetir en QA el ingreso, guardado, reapertura, confirmación y consulta de Borradores con datos ficticios. La evidencia local está en Verificación y calidad. |
| 12 | A, Violencia y Referencias · D-34 | Motivo de consulta con «Otro» y su detalle. Selección múltiple de tipos de violencia, medios, orígenes y referencias internas y externas. Corregir el nombre de «Otros Juzgados» y orientar al campo si se omite el origen. Implementado localmente con la migración 061. | Guardar varias opciones y sus detalles, reabrir, retirar una selección y volver a guardar. Probar «Otros juzgados» con ASCAN, origen sin seleccionar y «Ninguna» en referencia externa. Verificar la versión después del despliegue autorizado de la migración 061. |

La corrección 6 cubre los 409 `RELACION_INCOMPATIBLE` de alta atribuidos a la restricción geográfica. La migración 059 pasó la validación en PostgreSQL local desechable; el usuario reportó su aplicación y verificación sin errores en Neon (`nuevos_horizontes_qa`). Los detalles de verificación posterior no se aportaron. Los 409 de confirmación se siguen por separado. Los 400 de Referencias y demografía verificados se conservan como historial y controles de regresión.

#### Cambios de Admisión solicitados durante la prueba de Secretaría

Estado de los cuatro puntos: implementados localmente; la validación en QA queda pendiente.

| Cambio | Observación y criterio |
| --- | --- |
| Encabezado de Fichas confirmadas | Secretaría reportó dos fichas listadas como confirmadas que muestran «Borrador» al abrirlas. La captura de QA muestra «Borrador SYN-FI-002 · versión 2» y la insignia «Confirmada». El encabezado debe reflejar el estado de la ficha. Verificar las dos confirmadas y un borrador como control. |
| Límite de DPI/CUI en el buscador | Impedir ingresar un decimocuarto dígito al escribir o pegar un DPI/CUI y exigir 13 dígitos para lanzar esa búsqueda. Mantener la búsqueda por nombre. |
| País emisor por defecto | En Nueva ficha inicial, seleccionar Guatemala por defecto en «País de emisión del DPI/CUI» al elegir DPI/CUI como tipo de documento. El valor inicial corresponde al país emisor. |
| Fecha de atención por defecto | Inicializar «Fecha de atención» con la fecha actual de Guatemala al abrir Nueva ficha inicial. |

### 2. Reproducciones de QA en paralelo

La guía de ejecución está en [Plan de reproducción manual de incidentes pendientes](VERIFICACION_CALIDAD.md#plan-de-reproducción-manual-de-incidentes-pendientes). Indica las cuentas, los pasos, los controles y la evidencia para decidir qué hallazgos entran al plan de arreglos.

El cierre de sesión de Secretaría cerca de las 18:44 coincide con el vencimiento estimado de su credencial de acceso en la versión probada, que tenía una duración de 15 minutos. D-02 ahora fija un límite absoluto de 24 horas; en Q1 queda comprobar el aviso, la recuperación del borrador y la reproducción con actividad en QA.

| Orden | Casos | Evidencia para promoverlos a arreglo |
| --- | --- | --- |
| Q1 | 401 durante captura y 403 de listado de Secretaría. Verificación del vencimiento automático. | Verificados el cierre manual y la recuperación por vencimiento simulado con el frontend local conectado a QA. En el frontend desplegado, registrar por separado cualquier 401 al vencer y el 403 de listado si reaparece con sesión nueva. |
| Q2 | Residencia extranjera. | Registrar qué campos exigen un valor y si la interfaz o la API impide guardar. El parentesco de la persona agresora y los 400/404 ya revisados pasan a regresión de la versión desplegada. |
| Q3 | Catálogo clínico 403 y botón «Nueva ficha» de Medicina/Psicología; menús de Digitalización; acceso de coordinaciones; alta de niñez con Médico; Guardería, Albergue, Hoja evolutiva y accesos cruzados. | Comparar un caso autorizado y otro fuera de alcance. Registrar rol, capacidad, área y asignación vigentes, estado y operación exacta. Aplicar D-24 y D-31 donde corresponda. El cambio de política del catálogo queda sujeto a D-32. |
| Q4 | Demora al guardar Residencia y avanzar. | Tres ciclos instrumentados con `qa.secretaria` en `nuevos_horizontes_qa` confirmaron HTTP 200, persistencia y relectura. La validación de sesión y permisos sumó 0,55–0,57 s por solicitud. La espera de PostgreSQL observada desde la API fue aproximadamente el 99 % de su tiempo. El tramo más largo fue la lectura completa de la ficha después del guardado. Queda por separar la latencia de red, la cola del cliente y la ejecución en Neon. Los seis IDs nuevos y los dos históricos están en [Verificación y calidad](VERIFICACION_CALIDAD.md#q4--medición-instrumentada-de-residencia-en-qa--2026-12-29). |

### 3. Dependencias de decisión

- **Cambios solicitados al formulario.** D-34 aprueba las selecciones y los campos «Otro» de la fila 12. Siguen abiertas las reglas fuera de ese alcance, entre ellas la selección múltiple para riesgos, agresores y acciones, la obligatoriedad del medio de agresión, la geografía extranjera, el sexo infantil y la eventual restricción del país emisor. Los dos valores iniciales de Nueva ficha inicial se registran arriba.
- **Catálogo de persona enlace.** QA confirmó que `parentescos` contiene solo «Otro». Persona enlace conserva la casilla «Otro» y el combo consume el catálogo general. La migración 063 agrega las opciones iniciales aprobadas «Madre» e «Hija/o». Queda aplicarla en QA.
- **Persona enlace opcional.** Residencia muestra los campos al marcar «Hay una persona enlace». Al desmarcar y guardar se vacían los datos de ese contacto. El cambio usa las columnas vigentes y queda por verificar en el frontend desplegado.
- **Acceso y sesión.** La autorización del catálogo clínico depende de D-32. La duración y renovación definitivas se revisan con D-02. Las dudas sobre alcance por rol se contrastan con las reglas confirmadas antes de proponer nuevas capacidades.

Para cerrar cada corrección, repetir con datos ficticios el caso fallido y un control válido. Registrar versión, entorno y resultado en `VERIFICACION_CALIDAD.md`; agregar el identificador de solicitud cuando exista. Ejecutar `pnpm run check` antes de PR y verificar contra PostgreSQL desechable cuando se toque ese flujo.

### 4. Estado de incidentes y flujos pendientes — 2026-12-30

La lista se contrastó con el informe del grupo 4, la revisión por roles y la evidencia posterior de QA. Las pruebas locales y las ejecutadas con una API local conectada a QA se registran con su alcance. Los PDF quedan fuera de esta ronda.

#### Causa confirmada o diagnóstico parcial

| Caso | Pendiente |
| --- | --- |
| Q3 · Catálogo clínico, D-32 | La ruta `GET /api/v1/tipos-formulario` devuelve 403 por falta de una política explícita. Se reprodujo con Médico y el historial de `SYN-FI-001` abrió. Definir la autorización del catálogo, corregir el alta de fichas de Medicina y Psicología y comprobar el botón al cancelar y volver a abrir. |
| Q4 · Demora de Residencia | El frontend espera en serie el guardado y la lectura completa. En el ensayo instrumentado, la espera de operaciones PostgreSQL representó cerca del 99 % del tiempo de la API y la lectura fue el tramo más largo. Sigue pendiente el arreglo. La ejecución interna en Neon, red y cola del cliente aún no se han medido por separado. Usar los tiempos ya registrados como referencia. |
| Mensajes de acceso y estado | El estado vacío infantil puede decir que no hay registros cuando el listado fue filtrado por alcance. En otros 409 esperados falta distinguir expediente inactivo, operación repetida o ficha fuera de borrador. Ajustar los mensajes según el alcance permitido y verificar los controles de cada operación. |
| FI-06 · Residencia extranjera, D-34 | QA vio departamento y municipio obligatorios sin opciones al elegir Andorra. Pendiente confirmar la regla de captura para residencia, dónde se bloquea el guardado y la reapertura. El alta con país de origen extranjero ya tiene un arreglo independiente. |

#### Causa sin confirmar o flujo pendiente de reproducir

| Caso | Evidencia que falta |
| --- | --- |
| FI-01 · Sesión y listado de Secretaría | Verificar con sesión nueva los 401 durante captura y los 403 del listado, por separado. Comprobar aviso y reingreso al vencer automáticamente el acceso de 24 horas. El cierre manual ya recuperó el paso y los datos. |
| FI-04 · Tres 409 históricos al confirmar | Correlacionar cada ID original con ficha, versión, estado y restricción de PostgreSQL. El control de confirmación completa con `qa.secretaria` ya pasó. Los dos casos geográficos diagnosticados se conservan como regresión. |
| ÁR-02 y ÁR-03 · Coordinaciones, accesos cruzados y captura infantil | Probar historial confirmado y enlaces infantiles desde el expediente con D-24, separando consulta de alta. Revisar los enlaces a otras áreas, Documentos, Evolución y narrativas con los permisos efectivos del caso. Repetir alta infantil con Médico desde Familia y documentar el recorrido si reaparece una acción de alta directa. El hijo guardado por Secretaría y el listado general autorizado de Médico y Psicólogo ya se verificaron. |
| ÁR-04 y ÁR-05 · Guardería, Albergue y Hoja evolutiva | En Guardería, probar búsqueda, alta y consulta de Ficha Inicial, ficha del área y responsables con personal y coordinación. En Albergue, probar Concurrencia, estancias asignadas y Movimientos por rol. En Hoja evolutiva, separar consulta y captura en Médico y Coordinación de Guardería. |
| ÁR-04 · Inicio de Coordinación de Guardería | La cuenta recibió las capacidades esperadas. La captura ubicó el menú vacío en una ruta de Albergue bloqueada. Se corrigió localmente el regreso al inicio autorizado tras iniciar sesión y la disponibilidad del menú cuando se abre Albergue por URL directa. Queda verificar en el frontend desplegado. |
| ÁR-06 · Digitalización | Contrastar el inicio y el acceso a Capturas propias o a registros migrados con las capacidades efectivas de Digitalización de Ficha Inicial y de área. Registrar el bloqueo de un flujo autorizado si se reproduce. |
| Presentación y Dirección | Completar la revisión de asteriscos en los ocho pasos, DPI/CUI infantil de 13 dígitos, texto técnico de Familia y formato de fecha de MINGOB. Confirmar el alcance clínico de Dirección antes de clasificar los accesos reportados. |

Las propuestas sobre riesgo, agresores, acciones, obligatoriedad del medio de agresión, eliminación de «Otro» en sexo infantil y eventual restricción del país emisor siguen sujetas a D-17 y D-34. Se conservan como decisiones pendientes.

#### Implementado y pendiente de verificación en el frontend desplegado

- Validar el indicador «Guardada» ante un rechazo, la visibilidad de menús y rutas directas por capacidad, y el aviso al vencer la sesión. En el flujo de sesión, el cierre manual ya está aprobado.
- Verificar «Continuar ficha inicial» desde el expediente, el listado y el detalle de confirmadas propias por firma, y el encabezado, el nombre y el documento de la bandeja. El enlace al borrador y el alcance de confirmadas propias ya se comprobaron por API conectada a QA.
- Verificar los cambios de captura en la versión desplegada. Incluyen búsqueda por DPI/CUI, país emisor y fecha iniciales, aviso de DPI/CUI duplicado, origen extranjero con «N/A», retiro de «Lugar de nacimiento», teléfonos, Salud, catálogo de parentesco de la persona agresora, «Sin documento», las casillas de acompañante y persona enlace, y las selecciones múltiples aprobadas. Usar los casos con diagnóstico anterior solo como regresión.
- La aplicación de **059** y **060** fue reportada por el usuario. Se observó en QA la columna de orígenes múltiples prevista por **061**. Sigue pendiente el ensayo funcional de la versión desplegada con ese cambio. No consta aplicación de **062** y **063** en QA.

#### Fuera de la lista activa de incidentes

La confirmación completa de Secretaría y la recuperación del borrador tras cerrar sesión manualmente están aprobadas por el usuario. Los 400 y 404 de catálogos que el usuario dio por revisados se conservan como historial. El selector de tipo de acompañante que llamaba al catálogo retirado ya se quitó localmente. Se verificaron por API el guardado de Referencias con las etiquetas vigentes, la retirada de la referencia externa con «Ninguna», los dos avisos de municipio faltante y la captura y reapertura de niñez en Familia con Secretaría. La ausencia de hijos en un borrador sin derivación ni asignación es coherente con el alcance de la consulta clínica.

### 5. Plan de trabajo para comprobar los pendientes — 2026-12-30

Este plan se actualizará cuando lleguen nuevas capturas, identificadores de solicitud, resultados de pruebas o decisiones del equipo. La sección 4 conserva el estado de cada incidente y [Verificación y calidad](VERIFICACION_CALIDAD.md#plan-de-reproducción-manual-de-incidentes-pendientes) contiene los pasos detallados por rol. Las rondas de diagnóstico y de interfaz pueden avanzar en paralelo cuando el entorno ya está preparado. Los PDF quedan fuera de esta ronda.

| Orden | Trabajo y responsable propuesto | Resultado que deja listo el caso |
| --- | --- | --- |
| 1 | **Preparar QA.** Responsable del ambiente y persona que prueba. Registrar la versión de frontend y API, contrastar el estado real de las migraciones 059–063 y preparar cuentas y expedientes ficticios. Usar un borrador propio, uno de otra cuenta y un expediente confirmado con derivación y asignación vigentes. | Versiones, migraciones y precondiciones anotadas. Si falta alguna, marcar solo el caso afectado como bloqueado. |
| 2 | **Correlacionar y medir.** Codex o responsable de API y registros. Buscar los tres 409 históricos por ID y revisar por separado los 401 de captura y los 403 de listado cuando haya trazas. Para Residencia, partir de las mediciones de Q4 y comparar el arreglo futuro con la misma secuencia de guardado y lectura. | Causa por solicitud cuando haya evidencia. Si faltan registros, conservar el pendiente histórico y usar IDs nuevos solo para reproducciones nuevas. Para la demora, guardar los tiempos por etapa antes y después del cambio. |
| 3 | **Validar Admisión en pantalla.** Secretaría y, donde corresponda, Médico y Administración. Comprobar vencimiento automático, titularidad del borrador y de confirmadas, «Guardada» ante un rechazo y menú por permisos. En la versión que incluya los cambios, revisar documento, origen extranjero, acompañante, persona enlace, Salud, Violencia, Referencias y las validaciones visibles. Reproducir el caso de residencia extranjera por separado. | Cada arreglo pasa en la versión desplegada con su control correspondiente. Para residencia extranjera se identifica el punto del bloqueo y se registra la regla pendiente en D-34. |
| 4 | **Reproducir los flujos por área.** Cuentas de Medicina, Psicología, coordinaciones, Digitalización, Guardería, Albergue y Dirección. Probar historial infantil de coordinaciones, alta desde Familia con Médico, accesos cruzados, Capturas propias, búsqueda y responsables de Guardería, estancias y movimientos de Albergue, Hoja evolutiva y fecha de MINGOB. Comparar un caso autorizado y otro fuera de alcance. | Registrar qué falla en cada operación y qué rechazo coincide con la política. Si la única evidencia clínica es el 403 de variantes, seguir D-32. Probar cancelar y volver a abrir «Nueva ficha» cuando el catálogo esté habilitado. |
| 5 | **Resolver las decisiones y cerrar las correcciones.** Responsables de Seguridad y del área afectada. Confirmar D-32, la regla de residencia extranjera y el alcance clínico de Dirección cuando corresponda. Ajustar los mensajes de listas vacías y de rechazos esperados, y validar cada arreglo con el caso original y un control. | Decisión registrada cuando aplique, corrección verificable y evidencia de cierre en la versión probada. |

Para cada resultado se guardará el código del caso, la fecha y hora de Guatemala, la cuenta y el rol, la versión de la aplicación, el expediente ficticio, el resultado esperado y el observado. Añadir método, URL, HTTP y `X-Id-Solicitud` cuando haya una petición. Si la acción se bloquea antes de enviarla, adjuntar la captura y registrar «sin solicitud». Omitir credenciales y datos personales.

Con cada evidencia nueva, registrar el resultado en `VERIFICACION_CALIDAD.md` y actualizar la fila de la sección 4 con el estado y el siguiente paso. Usar **por reproducir**, **bloqueado**, **causa confirmada**, **pendiente de decisión**, **corregido pendiente de verificación**, **verificado** o **comportamiento esperado** según corresponda. La confirmación completa de Secretaría, la recuperación tras cierre manual y las comprobaciones ya aprobadas quedan como referencia para regresiones de versiones posteriores.

## Plan compartido de refactorización institucional — 2026-12-07

Este apartado es el tablero de trabajo para ambas personas. Marcar `[x]` solo
cuando exista evidencia comprobada, agregar fecha, responsable y referencia a
la prueba, commit o entrada de `VERIFICACION_CALIDAD.md`. Dejar `[ ]` para lo
pendiente, incluso si hay implementación parcial. Registrar bloqueos de negocio
en `DECISIONES_Y_DUDAS.md`. Las asignaciones siguientes son una propuesta de
reparto y pueden intercambiarse sin cambiar las reglas aprobadas.

### Reparto y dependencias

| Frente | Responsable propuesto | Alcance principal | Dependencias y coordinación |
| --- | --- | --- | --- |
| A. Admisión | Usuario y asistente de este chat | Beneficiarias, Ficha Inicial, catálogos, contratos y pantallas de admisión. | Usa el contexto y las políticas de Seguridad; acordar contratos antes de modificar archivos comunes. |
| B. Seguridad | Julio Tzicap | Sesiones, autorización, cuentas y auditoría de seguridad. | Publicar una interfaz compartida para A y los demás módulos; no acoplar a roles por nombre. |
| C. Módulos de atención | Equipo de este chat, nombre del responsable pendiente de confirmación | Medicina, Psicología, Legal, Social, Guardería, Albergue, Documentos y Evolución. | Pueden inventariarse en paralelo; integrar escrituras y autorización al disponer de A/B. |
| D. Reportes | Por asignar o en paralelo | Consolidado, MINGOB y listado anual de Ficha Inicial. | Contrastar con A y migraciones; D-06/D-14 delimitan indicadores pendientes. |
| E. Datos y operación | Responsable compartido | Migraciones, semillas, almacenamiento, despliegue, respaldo y restauración. | Coordinar cambios de esquema con todos; D-01, D-03 y D-07. |
| F. Integración y aceptación | Ambos | Pruebas cruzadas, matrices por rol y recorridos institucionales. | Acompaña todas las entregas y cierra después de A-E. |

La persona asignada a cada frente registra aquí su nombre al comenzar. Una
dependencia entre frentes no impide preparar pruebas o inventarios en paralelo.
No se asignan fechas ni se considera terminada una tarea por compilar.

### Estado de partida

- [x] Matriz institucional de roles y reglas transversales aprobadas; su aplicación dinámica debe verificarse. Evidencia: D-02 y matriz aportada por el equipo.
- [x] Instalación limpia y pruebas locales de migraciones 045/046 documentadas en `VERIFICACION_CALIDAD.md`.
- [ ] Migraciones 045/046 en el ambiente de pruebas: el usuario informó su aplicación exitosa. Falta registrar en `HISTORIAL_DOCUMENTAL.md` ambiente, responsable, hora, hashes, respaldo y verificaciones posteriores conforme a D-01; no reaplicarlas para obtener evidencia.
- [ ] Admisión compatible de extremo a extremo: la línea base documentó errores `42703` y `42P01`. La autenticación por sesión existente no acredita autorización por caso.
- [ ] Control integral: la línea base registró 23 pruebas frontend fallidas en Legal, Social y Guardería. Ver `VERIFICACION_CALIDAD.md`; volver a medir antes de atribuirlas a cambios nuevos.

### A. Beneficiarias y Ficha Inicial — usuario y asistente de este chat

Inicio (2026-12-07): asistente de este chat; inventario de compatibilidad en
curso. La migración 038 renombra la cabecera, secciones, relaciones y claves a
`ficha_atencion`; todavía hay SQL con nombres anteriores en los repositorios de
Beneficiarias y Ficha Inicial y en el servicio de expiración. Reportes también
contiene referencias que deben revisarse con su responsable. Las respuestas de
Beneficiarias y Admisión tienen consumidores en sus clientes React y en áreas,
incluida Guardería; no cambiar su forma sin revisar esos consumidores. Las pruebas
de integración de áreas incluyen referencias al esquema histórico y necesitan
evaluarse contra el plan de migraciones vigente. Las entidades y el repositorio de
Ficha Inicial tienen cambios locales previos sin confirmar; preservarlos durante
la integración. Este inventario es parcial y no acredita compatibilidad ni QA.

Avance local (2026-12-07): las consultas de secciones de Ficha Inicial y la
consulta de ficha del perfil de Beneficiarias usan los nombres de la migración
038; esta última filtra `INICIAL` y conserva la forma de respuesta. Compilación
API y 16 pruebas unitarias de servicios aprobadas; no prueban SQL ni el recorrido
en PostgreSQL. Siguen pendientes identidad, fotografía demográfica, transacción
completa, autorización y descarte de 046, entre los demás puntos del tablero.

Persistencia de identidad (2026-12-07): se incorporó el mapeo de
`documento_identificacion_beneficiaria` y un repositorio que recibe el manager
de la transacción, consulta documentos por página y reutiliza documentos ya
registrados. Su integración con las lecturas y escrituras heredadas de
Beneficiarias/Ficha Inicial sigue pendiente; no resuelve todavía los errores de
columnas retiradas. Ver evidencia unitaria en `VERIFICACION_CALIDAD.md`.

Integración parcial de identidad (2026-12-07): listados y coincidencias consultan
documentos por página y filtran CUI mediante EXISTS; el alta registra DPI o
pasaporte fuera del JSON y explicita el tipo INICIAL. El perfil ORM deja de
mapear columnas retiradas y admite estudiaActualmente. Los IDs antiguos de
estado de estudio y tipo de acompañante se rechazan sin inventar equivalencias.
La validación de Ficha Inicial admite como máximo una opción actual por catálogo
según respuesta del usuario registrada en D-17. Compilación API y 29 pruebas
unitarias aprobadas. No hay todavía verificación del flujo en PostgreSQL; la
residencia, fotografía y las restantes relaciones estructuradas siguen pendientes.

Unicidad de DPI (2026-12-07): D-17 confirma como máximo un DPI/CUI por
beneficiaria. La migración nueva 047 y el repositorio impiden agregar otro;
se conserva registro con pasaporte. Ver pruebas unitarias y PostgreSQL mínimo
en `VERIFICACION_CALIDAD.md`. Despliegue compartido e integración completa
siguen pendientes; esta evidencia no cierra el bloque A.

Residencia de Beneficiarias (2026-12-07): lectura y escritura usan
`area_residencial_categoria.residencia_id`, sin acceder a la tabla ni clave
residencial retiradas por 041. La sustitución conserva las categorías omitidas
como inactivas y reactiva las declaradas, usando el manager de la actualización.
La consulta reconstruye país/departamento/municipio con la función institucional
de geografía normalizada. Compilación API y 31 pruebas unitarias aprobadas;
falta ensayo de estas operaciones con el esquema completo de PostgreSQL.

Ensayo completo de repositorios (2026-12-07): completado para lectura, búsqueda,
alta con pasaporte, edición básica de identificación, descarte y rollback ante
conflicto infantil. Consulta de Ficha Inicial y escritura básica ya no usan las
columnas retiradas de CUI, país emisor o estado de estudio. La expiración usa los
nombres consolidados pero su proveedor no se registra hasta acordar el actor
automático. El descarte manual admite omitir motivo. Ver alcance y resultados
en `VERIFICACION_CALIDAD.md`. No marcar cierre: captura de todas las relaciones,
fotografía histórica y confirmación integral, contrato con Seguridad y actor
automático siguen pendientes. El control global conserva 23 fallos frontend.

Fotografía (2026-12-07): el alta crea una fotografía inicial en la misma
transacción con identidad, documento y datos demográficos disponibles; la edición
de identificación actualiza sus campos correspondientes. Verificado con
PostgreSQL desechable y pasaporte sintético. Permanecen pendientes las demás
páginas estructuradas y la validación completa de confirmación.

Avance adicional (2026-12-07): residencia y datos generales actualizan la
fotografía dentro de la transacción de página. Ensayo PostgreSQL completo
confirma el guardado demográfico y la conservación de `false`; quedan por
probar la ubicación y adaptar los restantes campos/relaciones y confirmación.

Riesgo (2026-12-07): respuesta y detalles de agresión a familiares se guardan
en la cabecera estructurada; ver prueba de PostgreSQL en VERIFICACION_CALIDAD.md.
Las demás relaciones y la confirmación integral permanecen pendientes.

Reapertura (2026-12-08): la consulta reconstruye esos tres datos desde la
cabecera de la ficha inicial; ver ensayo PostgreSQL en VERIFICACION_CALIDAD.md.
El resto de relaciones y la confirmación siguen pendientes.

Sectorización (2026-12-08): la aplicación de datos estructurados se extrajo a
`datos-estructurados.repository.ts`, conservando el mismo `EntityManager` de la
transacción de página. El repositorio principal quedó en 462 líneas y el
adaptador en 306; no se dividió la transacción. D-19 registra la diferencia entre
la fecha única de apoyo previo y las dos fechas exigidas por el esquema. La
adaptación integral de relaciones y confirmación permanece pendiente.

Apoyo previo (2026-12-08): D-19 confirma una sola fecha. La captura y reapertura
usan `fecha_inicio` como columna técnica y conservan `fecha_fin` histórica; la
migración 048 elimina su obligatoriedad para confirmar. El ensayo PostgreSQL
comprueba guardado y reapertura; aún falta probar la confirmación integral y
adaptar el resto de relaciones. La migración no se ha aplicado al entorno compartido.

Residencia y salud (2026-12-08): se integraron teléfonos de casa y de enlace y
condición de gestación/lactancia con lectura y prueba PostgreSQL. D-20 confirma
que semanas de gestación no se captura en Ficha Inicial; el backend rechaza el
campo y la interfaz debe coordinarse fuera del alcance backend. Las demás
relaciones y confirmación no están completas.

Lectura histórica (2026-12-08): en ficha confirmada, nombre, documento DPI,
fecha de nacimiento, demografía y geografía se proyectan desde la fotografía;
ensayo de nombre histórico aprobado. Faltan pruebas para los demás campos,
relaciones estructuradas y confirmación integral; no se declara cerrado el bloque.

Motivo de consulta (2026-12-08): el catálogo se resuelve mediante entidad, la
selección vigente se guarda en la relación estructurada y se reabre junto al
relato; al reemplazarla se conserva el vínculo anterior inactivo. Ver prueba
PostgreSQL en VERIFICACION_CALIDAD.md. Las demás relaciones siguen pendientes.

Violencia y riesgo (2026-12-08): tipo de violencia, objeto y factor de riesgo
usan entidades de relación estructurada y detalles Otra; guardado/reapertura
verificados con PostgreSQL. Quedan pendientes las restantes relaciones, entre
ellas discapacidad, situación socioeconómica, acompañante, agresores y referencias.

Relaciones sociales (2026-12-08): discapacidad de la fotografía, situación
socioeconómica y acompañante inicial integrados mediante entidades; guardado y
reapertura comprobados con PostgreSQL completo. Permanecen pendientes agresores
y referencias; la confirmación integral queda fuera de esta entrega.

Agresores y referencias (2026-12-08): persistencia y lectura del contrato de
captura individual integradas, conservando identidad compartida y fotografía de
atención. Referencias de origen, internas y externas integradas con retiro
lógico. Ensayo PostgreSQL completo y 33 pruebas unitarias aprobados; ver límites
en VERIFICACION_CALIDAD.md.

Revisión del bloque A (2026-12-08): el inventario y los avances anteriores no
constituyen cierre. Siguen sin adaptar idioma/estado migratorio/nacionalidad de
la página de identificación, etiquetas demográficas frente a IDs, categorías y
fotografía residencial en el flujo de ficha, período/vínculos de riesgo y las
narrativas de cierre que el esquema estructura fuera del JSON. Faltan la
confirmación integral, auditoría completa de ida y vuelta de todas las páginas,
concurrencia, negativos HTTP, permisos y contrato con Seguridad. El descarte
automático continúa sin proveedor registrado hasta resolver su actor. La 047 y
048 no se han desplegado a la base compartida. Frontend y pruebas React/API
quedan fuera del trabajo backend actual; el control global conserva los 23
fallos de línea base de Legal/Social/Guardería. Las nueve casillas permanecen
abiertas por esos alcances y verificaciones pendientes.

Actualización posterior (2026-12-08): idioma y estado migratorio catalogados,
nacionalidad declarada/país y categorías residenciales separados con fotografía
integrados en el backend. D-21 confirma los cuatro campos antes combinados.
Ensayo PostgreSQL de escritura y reapertura aprobado. Sigue pendiente adaptar
etiquetas demográficas, período/vínculos de riesgo y cierre estructurado, además
de confirmación y verificaciones integrales ya enumeradas. El frontend debe
consumir los campos residenciales separados; no se modificó en este trabajo.

Cierre del alcance backend previo a confirmación (2026-12-08): etiquetas e IDs
demográficos, detalles Otra/Otros, período y vínculo de riesgo y narrativas del
cierre adaptados. D-22 confirma las equivalencias de nombres y seguimiento como
JSONB narrativo; D-23 confirma las cuatro duraciones. Las nuevas 049/050 están
preparadas y probadas sólo en PostgreSQL desechable. El repositorio principal
queda en 318 líneas y la reconstrucción de lectura en 281, con adaptadores
sectorizados que conservan el manager transaccional. El borrador admite captura
progresiva sin exigir completitud de reportería ni perder narrativas omitidas.

- [x] Guardar y reabrir las relaciones estructuradas de las ocho páginas en el backend.
- [x] Adaptar nombres anteriores del cierre sin duplicar ni sobrescribir narrativas contradictorias.
- [x] Conservar seguimiento en el JSONB de secciones y consultar entrevistadora desde la creadora.
- [x] Verificar hijos, auditoría narrativa, conflictos de versión y rollback en PostgreSQL real desechable.
- [ ] Confirmación integral: excluida expresamente por el usuario de este cierre.

Las nueve casillas generales siguientes incluyen alcances adicionales de
Seguridad, interfaz y despliegue; no se declaran cerradas por estas pruebas de
backend. Continúan pendientes la autorización por caso/actor de expiración,
integración React/API, despliegue de 047–050 y la confirmación integral. No hay
preguntas de captura pendientes en este alcance. Evidencia y límites de QA en
VERIFICACION_CALIDAD.md.

- [ ] Inventariar contratos, DTO, entidades, consultas, pantallas y pruebas que usan nombres retirados; identificar consumidores antes de cambiar respuestas.
- [ ] Adaptar identidad a `documento_identificacion_beneficiaria`, expediente, residencia y fotografía demográfica. Mostrar y buscar CUI completo según permisos, con deduplicación y paginación.
- [ ] Sustituir referencias heredadas a `ficha_inicial` y sus claves por `ficha_atencion` y tablas relacionadas, distinguiendo la Ficha Inicial de futuras atenciones.
- [ ] Guardar beneficiaria, expediente, ficha, relaciones y auditoría en la transacción requerida por el esquema. Verificar una inicial vigente por beneficiaria y la recuperación ante conflictos.
- [ ] Permitir a las áreas autorizadas consultar la ficha estructurada compartida; controlar los detalles restringidos mediante referencia y asignación efectiva. Conservar autoría y asignaciones simultáneas.
- [ ] Completar guardado, reapertura y confirmación de acuerdo con los campos aprobados en D-04 y los requeridos por reportes. Las ambigüedades de campos se registran antes de imponer obligatoriedad.
- [ ] Integrar el descarte manual y automático de D-16 con la 046; asegurar actor autorizado, auditoría mínima, siete días desde la actualización y aviso cuando resten cuatro días o menos. Resolver el mecanismo del actor automático antes de habilitarlo.
- [ ] Respetar una selección actual en los campos múltiples aprobados sin retirar su infraestructura; identificar los campos concretos y conservar datos anteriores.
- [ ] Probar búsqueda, duplicados, alta, edición de borrador, confirmación, descarte y respuestas de error desde React hasta PostgreSQL con usuarios autorizados y denegados.
- Cierre: recorrido de Admisión completo y auditado en laboratorio, contratos y pruebas compartidos con B/D; registrar evidencia en `VERIFICACION_CALIDAD.md`.

#### Tarea A.1 — Completar Admisión y Beneficiarias antes del cierre de Seguridad

**Objetivo.** Entregar el recorrido funcional y reproducible de Ficha Inicial y del perfil compartido, desde React y Swagger hasta PostgreSQL. Mantener los controles de sesión, autoría y capacidad vigentes durante la refactorización. La evidencia actual cubre guardado y reapertura en backend y partes del recorrido HTTP. La confirmación a partir de las ocho páginas capturadas en el asistente sigue pendiente de acreditar.

**Decisiones del equipo para A.1**

El registro canónico es [DECISIONES_Y_DUDAS.md](DECISIONES_Y_DUDAS.md). La matriz y las migraciones indicadas abajo permiten localizar su implementación técnica.

| Decisión | Regla aplicable a A.1 | Dónde está registrada |
| --- | --- | --- |
| D-02 | Perfil básico compartido según capacidad. La creadora puede guardar su borrador mientras conserve `crear:ficha_inicial`. La fotografía registra por separado país de nacionalidad, nacionalidad declarada y país de origen. | [Aclaraciones para B.1](DECISIONES_Y_DUDAS.md#aclaraciones-para-b1--2026-12-08) y [matriz de permisos](../database/seeds/003_matriz_permisos_aprobada.sql). |
| D-04 | El borrador admite captura parcial. Para confirmar se completan los campos aplicables ya aprobados. La firma corresponde a la cuenta que confirma y se registra con fecha. | [Reglas completas de formularios](DECISIONES_Y_DUDAS.md#d-04--reglas-completas-de-formularios) y [migración 051](../database/migrations/051_firma_por_cuenta.sql). |
| D-16 | Un borrador y como máximo una Ficha Inicial vigente por beneficiaria. El descarte manual de un borrador propio conserva la auditoría mínima definida. | [Unicidad y descarte de la Ficha Inicial](DECISIONES_Y_DUDAS.md#d-16--unicidad-y-descarte-de-la-ficha-inicial) y [migración 046](../database/migrations/046_descarte_ficha_inicial.sql). |
| D-17 | Una selección actual por campo catalogado. Como máximo un DPI/CUI por beneficiaria, con prioridad frente al pasaporte. La corrección actualiza el DPI existente con auditoría. | [Campos múltiples y documento usado en Admisión](DECISIONES_Y_DUDAS.md#d-17--campos-múltiples-y-documento-usado-en-admisión) y [migración 054](../database/migrations/054_dpi_unico_beneficiaria.sql). |
| D-19 | El apoyo previo usa una sola fecha. | [Fechas del apoyo previo en Ficha Inicial](DECISIONES_Y_DUDAS.md#d-19--fechas-del-apoyo-previo-en-ficha-inicial) y [migración 055](../database/migrations/055_apoyo_previo_fecha_unica.sql). |
| D-20 | Excluir semanas de gestación de la captura de Ficha Inicial. | [Semanas de gestación en Ficha Inicial](DECISIONES_Y_DUDAS.md#d-20--semanas-de-gestación-en-ficha-inicial). |
| D-21 | Colonia, barrio popular, asentamiento y zona tienen campos separados. | [Categorías residenciales separadas](DECISIONES_Y_DUDAS.md#d-21--categorías-residenciales-separadas). |
| D-22 | Usar las narrativas canónicas de riesgo, plan de seguridad y entrevista inicial. Guardar el seguimiento como texto de la Ficha Inicial. La entrevistadora se lee de la cuenta creadora. | [Narrativas canónicas y seguimiento de Ficha Inicial](DECISIONES_Y_DUDAS.md#d-22--narrativas-canónicas-y-seguimiento-de-ficha-inicial) y [migración 056](../database/migrations/056_seguimiento_narrativo_inicial.sql). |
| D-23 | El período de agresión usa las opciones catalogadas «Varios días», «Varios meses», «Varios años» y «Otro». | [Opciones del período de agresión](DECISIONES_Y_DUDAS.md#d-23--opciones-del-período-de-agresión) y [migración 057](../database/migrations/057_catalogo_duracion_agresion.sql). |

| Orden | Trabajo | Criterio de aceptación |
| --- | --- | --- |
| 1 | Alinear contratos React y API. Cotejar las ocho páginas con los DTO, `ficha_atencion`, las relaciones estructuradas y la fotografía. Resolver primero los campos residenciales combinados de React conforme a D-21 y retirar la captura de semanas de gestación conforme a D-20. Alinear fecha de apoyo previo, selecciones vigentes, campos «Otro» y narrativas con D-17, D-19, D-22 y D-23. | La interfaz, Swagger y API usan los mismos nombres, formatos y claves de catálogo. Por página se identifica su destino de persistencia y cómo se reconstruye al leer. Los campos pendientes de decisión se registran antes de cambiar su comportamiento. |
| 2 | Completar alta, bandeja de borradores, reapertura y guardado de Identificación, Residencia, Datos de salud, Familia, Violencia, Riesgo, Referencias y Entrevista y cierre. Reutilizar los mapeos probados del backend. | Un alta admitida crea beneficiaria, expediente y borrador en la misma transacción con la cuenta creadora. Tras guardar y recargar cada página se recuperan los datos capturados. Los conflictos de versión y los errores de validación preservan el borrador. Se prueba la unicidad de Ficha Inicial y la selección actual de catálogos conforme a las decisiones vigentes. |
| 3 | Completar confirmación desde el asistente a partir de lo capturado durante la prueba. Verificar los datos requeridos para la fotografía demográfica y la reportería según D-04 y los contratos confirmados. | Una ficha completa pasa a `CONFIRMADA`, conserva la fotografía de la atención y registra la cuenta, fecha y auditoría. Una ficha incompleta, una versión desactualizada o una cuenta ajena reciben el error previsto y la ficha conserva su estado anterior. El recorrido de aceptación completa todos los datos por la API. |
| 4 | Integrar el descarte manual por la creadora. Verificar la vigencia y el aviso del borrador conforme a las reglas confirmadas. | Un segundo borrador sintético se descarta por la ruta normal y se verifica el efecto de D-16 y la auditoría mínima. Los casos de otra autoría o ficha confirmada conservan los datos. La ejecución automática queda como dependencia de Seguridad mientras se resuelve el actor autorizado. |
| 5 | Completar Beneficiarias. Verificar listado, filtros, coincidencias por nombre y CUI completo según contrato, detalle del perfil compartido, narrativas restringidas e inactivación y reactivación por las capacidades declaradas. | El listado coincide con el detalle y el total corresponde a los registros visibles. El perfil devuelve los campos permitidos. La ficha confirmada conserva la identidad de su fotografía. Inactivar y reactivar preservan ficha, historial y auditoría y respetan versión y estado. La edición general y el historial directo conservan la denegación por defecto hasta contar con política aprobada. |

Avance local: el perfil ya ofrece inactivación y reactivación según las capacidades `inactivar:expedientes` y `restaurar:expedientes`, y exige motivo y versión. El backend incrementa la versión y la prueba PostgreSQL desechable verifica ambas transiciones, el rechazo de versión obsoleta, la conservación de ficha/historial y la auditoría. Typecheck, suite y compilación frontend pasan; la prueba de componentes verifica ambas acciones y su ocultamiento sin permiso. Falta integrar este flujo desde React por HTTP/MCP y verificarlo en `nh_pruebasrutas`, como parte del punto de entrega.

**Punto de entrega a Seguridad.** En una base local desechable con el manifiesto vigente, completar desde la interfaz un caso de alta, guardado de las ocho páginas, recarga y confirmación. Completar un segundo caso para descarte y un expediente independiente para inactivación y reactivación. Repetir las operaciones y sus errores aplicables con Newman mediante el MCP, verificar el estado persistido y la auditoría, y usar una segunda cuenta para probar los rechazos básicos de autoría, sesión o capacidad. Registrar en `VERIFICACION_CALIDAD.md` qué pasó por React, qué pasó por HTTP y qué se comprobó en PostgreSQL. Una confirmación preparada por semilla sirve para ensayar lecturas. La evidencia de confirmación de A.1 se obtiene del recorrido de captura.

**Continuidad de B.1.** Con los contratos y recorridos de A.1 acreditados, ampliar la matriz de estos endpoints por rol, área, referencia, asignación, vigencia y estado. Resolver en Seguridad el actor automático de expiración y las políticas pendientes de edición general e historial antes de habilitar esos accesos. Los ciclos de las fichas de área y el desarrollo de reportes conservan sus propios bloques de trabajo.

### B. Seguridad y cuentas — compañero

- [ ] Inventariar rutas y capacidades, identificar acceso faltante por operación, ámbito, caso, referencia, asignación, autoría, vigencia y estado. Denegar por defecto y aplicar la matriz aprobada. Inventario estático del 2026-12-08 registrado en `VERIFICACION_CALIDAD.md`. Aplicación dinámica parcial. Ver el traspaso y plan en esta sección.
- [ ] Acordar con A/C una interfaz de contexto autenticado y autorización para lectura, creación, confirmación y descarte. Definir errores y manejo de transacciones de auditoría sin cambiar contratos por inferencia.
- [ ] Aplicar el perfil compartido y sus límites, documentos del área, permisos independientes de consultar/imprimir/descargar/exportar y consulta de auditoría sensible con motivo.
- [ ] Completar asignaciones adicionales, vigencias y revocación de sesiones al vencer Digitalización; preservar el rol principal y el historial de autoría.
- [ ] Compatibilizar creación y reactivación con el correo único entre cuentas activas de la 045. Resolver la opción pendiente de cambio de correo y revocación en D-02.
- [ ] Probar usuario/contraseña, verificación de correo, recuperación, segundo factor por correo, cierre y rotación de sesiones, expiración y límites de intentos; completar únicamente las reglas ya decididas.
- [ ] Ensayar privilegios mínimos para la conexión de aplicación, identidad separada para migraciones y validación TLS. Coordinar con E sin publicar secretos.
- [ ] Probar accesos positivos y negativos por rol, caso propio/asignado/ajeno, área, referencia, vigencia, API y URL directa; incluir Dirección, Administración, Secretaría, Guardería y Digitalización.
- Cierre: matriz de pruebas con evidencia por operación y caso; documentación de contratos y políticas compartidas.

#### Traspaso de B.1 y plan de continuidad — 2026-12-08

El trabajo está en la copia local de `Sistema-Nuevos-Horizontes`, rama `main`, base `e5c465f`. Al preparar el traspaso había 150 entradas en `git status --short`, incluidos cambios previos y archivos nuevos. Revisar el diff y los archivos sin seguimiento antes de mover o confirmar nada. El alcance de continuidad es B.1 y sus dependencias solicitadas de captura y confirmación. Mantener abierta la primera casilla de B hasta cumplir los criterios de cierre de este apartado.

**Fuentes de decisión**

- Usar `DECISIONES_Y_DUDAS.md` como registro de acuerdos, la matriz institucional aprobada y `database/seeds/003_matriz_permisos_aprobada.sql` como representación de permisos instalada. Si discrepan, comprobar el acuerdo antes de ampliar acceso. La matriz de referencia está en [Matriz institucional](https://docs.google.com/document/d/1lXV63u6iuPH_ydJ0nl3RTitU4Rn3cUkQ-BvHnWQT2jg/edit).
- La fuente de campos por variante está en [Fichas de área](https://docs.google.com/document/d/13JxtFGlq7D9jEcwGpP3Z_wKBNm8iTZbG4XlXyfHXS0Y/edit). Guardería usa la ficha Word aportada por el responsable y los acuerdos de D-04. Las tareas de documentos de traspaso históricos se contrastan con la petición vigente.
- El perfil compartido básico se consulta en cualquier expediente con su capacidad. Los datos restringidos se controlan por alcance y, donde corresponda, por referencia interna al área y asignación vigente. El país de nacionalidad es independiente del de origen. El borrador inicial lo guarda su creadora. El borrador de área lo descarta su capturista con autorización vigente de esa área. Administración adicional vigente puede asignar roles si tiene la capacidad.
- La firma es la cuenta autenticada que confirma, con fecha en la base. Las correcciones admiten varios guardados bajo autorización personal, revocable y de 24 horas. Cada guardado lleva su propio motivo y registra actor, fecha y valores anteriores y posteriores. En Guardería se admiten excepciones aplicables y se exige al menos un responsable identificado con nombre, DPI, parentesco y teléfono.

**Implementación local que debe conservarse**

| Bloque | Cambios y puntos de entrada |
| --- | --- |
| Seguridad y acceso | Inventario de 101 rutas en `VERIFICACION_CALIDAD.md`. Guardias y autorización dinámica por rol principal o adicional vigente, ámbito y expediente. Proyección básica compartida, lecturas infantiles y narrativas limitadas por caso y área, Valores Otros restringido a su capacidad. Consultas de fichas filtran antes de paginar. Documentos usa la relación de expediente y área. Egreso de Albergue comprueba coordinación y asignación. |
| Migraciones | 047 y 048 crean/protegen asignaciones adicionales, 049 admite Administración adicional vigente, 050 fija el área de destino de la referencia interna, 051 registra firma por cuenta, 052 exige responsable de Guardería, 053 guarda excepciones de Guardería. Están en `database/migrations/manifest.json`. El historial documenta aplicaciones anteriores de asignaciones en Neon. Comparar por hash y esquema antes de cualquier aplicación posterior. |
| Guardería | Selector con capacidad de inscripción, referencia y asignación. Borrador de un niño activo del expediente. Responsables con proyección acotada para personal y gestión por Coordinación. Confirmación con datos escolares, familiares y de salud, excepciones explícitas y firma por cuenta. Paternidad utiliza `persona_relacionada` y `padre_nino` con versión y auditoría. Puntos de entrada en `src/modules/formularios/guarderia` y `frontend/src/modules/guarderia`. |
| Ficha Inicial | Autoría, descarte auditado, identificación, residencia, datos generales y fotografía demográfica. `ficha-inicial.repository.ts` completa la fotografía al confirmar. `secciones-catalogadas.ts` guarda y reconstruye motivo de consulta, situación socioeconómica, idioma, estado migratorio y origen de referencia. Mantener compatibilidad con los nombres del asistente de admisión. |
| Áreas clínicas y correcciones | El motor de `src/modules/formularios/shared` captura y valida las tres variantes de Medicina; Psicología guarda detalle y examen mental. Legal y Trabajo Social tienen captura, confirmación y corrección auditada. La API ofrece solicitar, aprobar y revocar correcciones. Confirmación de Psicología e interfaz de correcciones pendientes. |

**Estado de continuidad en la rama B.1.** El ensayo versionado `test/admision-consolidada.integration.cjs` cubre el guardado y la reapertura de Datos generales que bloqueaban el ensayo de escritorio. El motor común usa el tipo de la cabecera al crear los detalles conforme a la 042 y vuelve a evaluar la capacidad específica de Guardería en cada operación. Coordinación puede reabrir su borrador de Guardería editable con referencia y asignación vigentes. D-24 habilita la consulta de todas las fichas confirmadas del área de la coordinación, con independencia de la cuenta capturista y de la asignación al expediente. El selector de Guardería muestra el historial infantil autorizado y distingue los casos donde se puede inscribir. Responsables de Guardería comprueba la asignación del expediente en el ámbito de la capacidad. Los resultados y límites del ensayo local se registran en `VERIFICACION_CALIDAD.md`.

**Orden de trabajo**

1. **Reproducir la base.** Revisar `AGENTS.md`, `GUIA_TECNICA.md` y D-04. Conservar cambios previos del checkout. Compilar TypeScript, verificar el manifiesto, y ejecutar el ensayo completo con el indicador de matriz activado. Registrar cada fallo con su operación y estado esperado antes de cambiar reglas.
2. **Cerrar la captura de Ficha Inicial.** Inventariar campos del asistente por sección contra los mapeos y restricciones vigentes. Completar tipos de violencia, objetos, factores, tiempo y vínculos de riesgo, y los campos aún faltantes de identificación, residencia, salud y referencias que el esquema exige estructurar. Resolver cada selección por clave de catálogo. Conservar los textos libres y el historial de «Otro» en sus relaciones auditadas. Usar las reglas ya aprobadas para reactivar o retirar relaciones, y resolver ambigüedades reales antes de alterar el esquema. Probar guardar, cambiar, retirar, reabrir y confirmar todas las páginas desde el asistente, con dos cuentas.
3. **Cerrar Psicología.** Mapear datos generales a su representación canónica, familiares de niñez y de mujer a sus relaciones, y fotografía de hijos y cónyuge donde corresponde. Comparar cada campo requerido con la fuente, conectar captura y validación en las dos pantallas, aceptar cero y falso como valores ingresados, y exigir detalle condicional solo cuando aplique. Verificar borrador, recarga, errores por campo, negativa por falta de acceso y firma por cuenta en ambas variantes. Repetir la prueba de las tres variantes de Medicina sobre las rutas HTTP y el formulario web.
4. **Completar correcciones.** Conectar desde las fichas las solicitudes y la resolución por Coordinación. Trasladar la autorización personal y el motivo de cada guardado a las interfaces. Verificar alcance del área, caducidad, revocación, múltiples guardados, auditoría y firma original. Ampliar variantes o campos corregibles únicamente conforme a los acuerdos vigentes y dentro del alcance solicitado.
5. **Cerrar B.1 por operación.** Revisar las rutas denegadas del inventario de `VERIFICACION_CALIDAD.md` y su correspondencia con la matriz. Para cada operación, registrar permiso o denegación explícita y verificar la ruta HTTP para cuenta sin sesión, sin capacidad, área ajena, expediente ajeno, referencia incorrecta, asignación vencida y estados pertinentes. Validar totales, respuesta y auditoría. Mantener la denegación por defecto para operaciones sin autorización aprobada. Marcar B.1 completa solo al adjuntar evidencia y confirmar cobertura de las rutas ya habilitadas.

**Reproducción de pruebas**

- Usar Node.js 24 y PostgreSQL 18 local desechable. Desde el checkout, ejecutar `node scripts/listar-migraciones-instalacion.cjs` y `node node_modules/typescript/bin/tsc -p tsconfig.build.json`.
- El ensayo de escritorio está en `C:/Users/VICTUS/Documents/Codex/2026-12-08/hola-como-estas-x20/work/verificar-b1-matriz.ps1`, con el código en `verificar-b1.cjs` en la misma carpeta. En PowerShell establecer `$env:B1_TEST_MATRIZ='1'` antes de ejecutar el script con `-Port <puerto-local-libre>`. El script instala el manifiesto en una base desechable y guarda el TAP bajo `test-results`. Confirmar que se ejecuta la rama de la matriz, pues el ensayo base pasa aunque esa rama esté desactivada. Si el siguiente agente trabaja en otro checkout, ajustar las rutas de ambos scripts o trasladar las pruebas al arnés del repositorio.
- El ensayo versionado alternativo se ejecuta con `pnpm build:api` y `node --test test/admision-consolidada.integration.cjs`. Levanta PostgreSQL 16 desechable con Docker, carga el manifiesto y ejecuta el subensayo de la matriz institucional para Guardería y Legal.
- Referencia de resultados y límites en `VERIFICACION_CALIDAD.md`. Distinguir inspección estática, pruebas web con servicios simulados, ejecución del repositorio en PostgreSQL y recorrido HTTP/UI integrado. Usar exclusivamente datos ficticios y registrar los resultados en el documento canónico.

#### Servidor MCP para pruebas locales de B.1

1. **Inventariar y ejecutar.** El servidor MCP por `stdio` lee `/api/docs-json` y usa Newman para ejecutar casos definidos en el repositorio con cuentas sintéticas. Ya están disponibles `listar_operaciones`, `ejecutar_escenario` y `ver_cobertura`.
2. **Completar la matriz de Coordinación.** Priorizar D-24 en cada área a la que aplica. Sembrar fichas confirmadas de distintas trabajadoras para comparar listado, detalle, paginación y alcance entre áreas con las cuentas correspondientes.
3. **Probar escrituras y auditoría.** Incorporar creación, guardado, reapertura y confirmación de Ficha Inicial, los flujos aprobados de las áreas y las correcciones. Usar casos sintéticos independientes y comprobar el estado persistido, la firma y la auditoría cuando correspondan.
4. **Cubrir el inventario restante.** Comparar método y ruta con la matriz aprobada. Agregar por módulo los casos de acceso, denegación, validación y estados pertinentes. Registrar las diferencias y mantener la denegación por defecto mientras la política de una ruta siga pendiente.
5. **Repetir antes del cierre.** Ejecutar los escenarios sobre una base desechable preparada con el manifiesto vigente. Registrar resultados reproducibles, rutas pendientes y casos omitidos en `VERIFICACION_CALIDAD.md`. Aplicar los criterios de cierre de B.1 antes de marcarla completa.

### C. Áreas, Guardería, Albergue y documentos

Seguimiento del 2026-12-08, rama `refactorizacion/modulos-atencion` sobre `e5c465f`. Responsable operativo: equipo de este chat. La identificación nominal está pendiente de confirmación.

- [x] Ejecutar la línea base anterior al cambio y verificar en solo lectura efectos de 045/046 en Neon de referencia. Evidencia en `VERIFICACION_CALIDAD.md`.
- [x] Exigir sesión en las cuatro operaciones públicas de Evolución. Ocho rechazos esperados comprobados con Nest y Neon aislado. El contrato de persistencia y la autorización efectiva siguen pendientes.
- [x] Sustituir el vínculo obsoleto de la lectura interna de Evolución para Social. Neon aislado comprueba orden, límite y separación por área/expediente; commit `547fe6e`.
- [x] Proteger la entrada a Documentos con la sesión existente y adaptar el transporte PDF; commit `2ef5391`. La separación de permisos por operación y expediente sigue pendiente.
- [x] Exigir sesión en las seis operaciones del controlador de Legal. Se verificaron 12 rechazos HTTP 401. Quedan pendientes los recorridos autenticados con permisos efectivos y persistencia compatible.
- [x] Validar suites dirigidas de Legal y Guardería con los controles actuales; commits `f54999c` y `9546e6d`.
- [ ] Recuperar el resumen de riesgo de Social cuando su consulta de expediente y alcance esté validada. La suite conserva la prueba de la regresión; commit de pruebas `31fc758`.
- [x] Adaptar el ingreso, los movimientos con asignación identificada y el egreso de Albergue. Prueba transaccional en Neon y 15 pruebas web aprobadas. Nacimiento y concurrencia entre dos conexiones para ingreso, salida y retorno verificados en Neon aislado. Desde React se comprobaron historial, salida con persona externa o cuenta interna, retorno, egreso y nacimiento vinculado al expediente y la estancia. El ingreso por pantalla sigue bloqueado por la búsqueda de Admisión. Siguen pendientes la autorización por estancia y el alcance de D-26 (catálogo retirado, salida sin asignación).
- [x] Alinear el área y la proyección de cabecera del repositorio de responsables con 042. Captura y lectura auditadas aprobadas en Neon aislado con reversión. Quedan pendientes la verificación desde React y los permisos efectivos.
- [x] Exigir sesión en los controladores propios de Guardería y comprobar 16 rechazos en ocho operaciones. Quedan pendientes los permisos efectivos y las rutas del motor común.
- [x] Consultar paternidad de Guardería mediante `persona_relacionada`; se verificaron identidad, paginación y cruce de expediente rechazado en Neon aislado. Faltan escrituras y permisos efectivos.
- [x] Recuperar en backend el resumen de Social con CUI enmascarado. Aún falta habilitar la consulta desde el listado con alcance de expediente confirmado.
- [x] Psicología: la consulta compartida ya deriva el área desde `tipo_formulario`; repositorio/SQL devolvió dos fichas sintéticas en Docker local sin `42703` (evidencia en `VERIFICACION_CALIDAD.md`, 2026-12-10). La integración React y HTTP por rol sigue pendiente.
- Psicología, compatibilidad de campos (2026-12-11): alta y edición ahora devuelven `DATOS_INVALIDOS` por campo para los dos contadores que 041 retiró, evitando `42703` y sin persistir parcialmente. D-28 debe resolver su mapeo antes de habilitar su guardado; evidencia unitaria en `VERIFICACION_CALIDAD.md`.
- [ ] Psicología: resolver con A/B la proyección de la fotografía histórica de hijas e hijos en D-28.
- [x] Alinear los listados propios de Medicina al esquema con el contrato aprobado en D-27. Consultas de solo lectura en refactor y tres variantes verificadas en laboratorio reversible. Sigue pendiente la autorización efectiva (D-25).
- Regresión local 2026-12-10: el arnés efímero consolidado aprobó 4/4 escenarios; tres suites PostgreSQL reversibles en `nh_frente_c_demo` aprobaron Medicina, Albergue y responsables de Guardería (3/3). La cobertura y los límites se detallan en `VERIFICACION_CALIDAD.md`; no acredita recorridos HTTP de escritura de Legal ni integración completa React/API.
- Criterio de avisos: **60 %** al comprobar la compatibilidad en Neon de los flujos propios sin dependencias, **80 %** al verificar los contratos con A/B y los accesos por rol y expediente, **100 %** al aprobar los recorridos completos, la auditoría y el control integrado. Ninguno de esos hitos se acredita todavía.


Compatibilidad de cabecera (2026-12-09): la entidad TypeORM y las lecturas ORM de Legal, Social y Guardería usan `tipo_formulario.area_id`; las altas ya no escriben columnas retiradas por 042 ni derivan la fotografía desde el perfil. Fixtures sintéticas de los tres recorridos se alinearon con el manifiesto consolidado. Commit `3c44876`; evidencia en `VERIFICACION_CALIDAD.md` e historial. Esta corrección parcial no marca completa la auditoría de esquema ni los flujos de escritura: D-33 permanece pendiente y la validación autenticada está bloqueada por D-25/D-32.

- Orden de integración: (1) acordar contexto y autorización con A/B; (2) corregir la proyección de identidad y área de formularios; (3) validar las escrituras por módulo; (4) integrar la bitácora, PDF y correcciones por ámbito; (5) comprobar recorridos en navegador por rol. Mientras se acuerdan los contratos pueden continuar pruebas y verificaciones independientes.


- [ ] Comparar los mapeos y SQL de cada módulo con el esquema final, incluidos `formulario_area`, `documento_area`, `entrada_evolutiva`, `padre_nino` y estados derivados de Albergue.
- [ ] Adaptar Medicina, Psicología, Legal y Social por módulo, conservando transacciones, versiones, auditoría, permisos de área y flujos confirmados.
- [ ] Integrar correcciones personales autorizadas por coordinación, con vigencia y revocación según la matriz. No resolver reglas pendientes de D-04/D-05 por inferencia.
- [ ] Guardería y Admisión (D-31): buscar madres por nombre o DPI/CUI, consultar Ficha Inicial completa y crear borradores con los tres roles. Confirmar sólo con coordinación. Verificar en interfaz y API que la niñez devuelta esté vinculada a la madre seleccionada.
- [ ] Guardería: coordinación conserva sus permisos aprobados; trabajadora consulta nombre, DPI/CUI y parentesco del representante asignado. Paternidad no concede permiso de recogida y no se registran entradas/salidas de niñas o niños. Verificar acceso y contratos.
- [ ] Albergue: verificar ingreso, salida temporal, retorno, egreso definitivo, nacimientos, historial y permisos. Sin administración de espacios ni gestión documental en el alcance aprobado.
- [ ] Documentos: acceso por área y caso, separación entre lectura y descarga y auditoría; integrar bucket privado y enlaces temporales cuando se definan los detalles de D-03.
- [ ] Resolver y volver a ejecutar las pruebas fallidas de Legal, Social y Guardería; probar cada módulo con roles permitidos y denegados.
- Cierre: cada área tiene recorrido propio persistido y auditado, contratos actualizados y pruebas con su matriz de acceso.

Control integrado actualizado (2026-12-10): `pnpm run check` pasó tras la sincronización remota; ver `VERIFICACION_CALIDAD.md`. Esto confirma tipos, pruebas automatizadas y builds, pero no completa C.1 ni verifica persistencia PostgreSQL porque no se ejecutaron recorridos de escritura.

Avance de compatibilidad (2026-12-10): se corrigió la proyección de `areaId` de listados y referencias Legal desde `tipo_formulario`; las lecturas ORM de Legal y Social se comprobaron contra sus datos sintéticos locales. El listado y detalle HTTP de Legal continúan pendientes: la suite vigente no aporta sesión y recibe 401. No se marca C.1 como completada. Evidencia en `VERIFICACION_CALIDAD.md`.

#### Tarea C.1 — Recorridos funcionales de Atención antes de ampliar B.1

**Base del plan.** Revisión de `refactorizacion/modulos-atencion` en `f81726a`. El control integrado del merge aprobó compilación, tipos y suites. Las pruebas de integración contra Neon de Medicina, responsables de Guardería y Albergue quedaron omitidas en ese control. En el laboratorio local, el MCP aprobó 72 comprobaciones de listado y detalle D-24 en cinco áreas. Esa evidencia acredita el historial confirmado. Las escrituras de área se verifican con fichas creadas durante sus recorridos. [Evidencia por ambiente y capa](VERIFICACION_CALIDAD.md).

| Módulo | Punto de partida comprobado | Trabajo y prueba funcional del bloque C |
| --- | --- | --- |
| Medicina | Historial propio alineado con D-27 y tres variantes verificadas en repositorio. El motor común tiene confirmación específica para mujer, adolescente y niñez. React conserva la captura ante una respuesta incierta. | En cada variante, crear, guardar, reabrir y confirmar con el motor común. Validar edad e identidad históricas, detalle y firma. Usar un niño vinculado para Niñez y comprobar la referencia y asignación requeridas. Reproducir versión obsoleta y respuesta perdida. Los historiales propios sin política quedan para B.1. |
| Psicología | Listado común e historial D-24 comprobados. El motor admite borradores con examen mental. La confirmación del motor común todavía rechaza ambas variantes por falta de validación clínica. | Completar mujer y niñez con los campos aprobados en D-04. Probar guardado, reapertura, examen mental y, una vez integrada la validación, confirmación y firma. Separar el resumen familiar de mujeres pendiente de D-28 y los casos de ausencia de fotografía y conteo cero. |
| Legal | El listado de fichas y las consultas de referencias pasaron en el MCP. Hay evidencia de repositorio de alta y confirmación de Ficha Legal y de derivación interna con destino y actor. | Ejecutar el ciclo de Ficha Legal y una derivación interna desde el caso permitido. Comprobar persistencia, destino, versión, firma y auditoría. Preparar pruebas de servicio para crear, editar y confirmar la Hoja de Referencia. Sus rutas de escritura siguen cerradas a la espera de política. |
| Trabajo Social | Listado paginado verificado en el MCP. Alta y confirmación pasaron en repositorio. Existe lectura interna para el resumen. | Crear, guardar, reabrir y confirmar una ficha social con contenido aprobado, verificar la proyección y comprobar versión, estado y firma. Probar la fuente interna del resumen con datos sintéticos y mantener cerrado su endpoint público mientras se resuelven alcance y contenido con D-05 y D-25. |
| Guardería | Selector e historial D-24 pasaron por HTTP, incluido historial sin permiso de inscripción. El repositorio verificó confirmación con responsable, firma y las excepciones aprobadas. Padres y responsables usan la identidad normalizada y ya tienen controles de versión en los flujos implementados. | Partir de una madre y un niño vinculados. Probar inscripción, borrador, responsables, reapertura y confirmación. Verificar responsable obligatorio y datos de otro expediente. Probar la lectura de paternidad y las escrituras del alcance ya definido. Dejar los casos de nombre desconocido o identidad compartida en D-30. Preparar búsqueda de madre y contexto con A. Las pruebas de los tres roles de D-31 dependen de la matriz de B. |
| Albergue | Ingreso, salida temporal con persona identificada, retorno, egreso y nacimiento tienen evidencia de repositorio o interfaz en laboratorio. El egreso tiene política explícita. El ingreso completo desde React requiere repetir la búsqueda tras la integración con A. | Comprobar búsqueda, identidad y estado de la Ficha Inicial. Verificar el ciclo de estancia, un nacimiento en estancia activa, el bloqueo de un segundo ingreso activo y el rechazo de egreso con salida pendiente. En las rutas cerradas, probar la lógica en PostgreSQL a través de servicio o repositorio. Mantener con D-26 la salida sin persona asignada y el catálogo retirado. |
| Documentos | El MCP verificó listado, contexto, metadatos, versiones y descarga. El binario y sus versiones se vinculan por expediente y área. La carga usa `formularioId` para resolver el contexto vigente. | Probar carga multipart desde React y Newman, nueva versión, descarga con la misma huella y anulación auditada en un documento sintético. Verificar rechazo de PDF inválido y preservación de versiones. Mantener en D-29 el contrato documental definitivo y en D-03 el almacenamiento de despliegue. |
| Hoja Evolutiva | La lectura interna de Social usa expediente y área. Las cuatro rutas públicas siguen cerradas y el servicio aún consulta la columna retirada `entrada_evolutiva.formulario_id`. | Adaptar el acceso a persistencia al esquema por expediente y área. Preparar pruebas de servicio de listado y conteo, creación, corrección con versión y revisiones con actor y acción canónica. Acordar el contrato de filtros y el contexto autenticado en D-25 antes del ensayo HTTP positivo. |
| Correcciones personales | El backend ya tiene solicitud, aprobación, guardado autorizado y revocación. PostgreSQL verificó el flujo en Legal y la conservación de la firma. | Conectar solicitud y resolución en React y repetir en el MCP un ciclo con dos cuentas. Comprobar motivo y auditoría por guardado, revocación, vencimiento y conservación de la firma. Llevar a B.1 el contraste de autorizaciones por rol, expediente y área. |

**Orden de trabajo.** Primero, acordar con A el identificador de beneficiaria, expediente y niño, y distinguir perfil actual de fotografía histórica. Ejecutar la búsqueda real y el conjunto D-24 como regresión. Segundo, cerrar las escrituras existentes de Medicina, Ficha Legal, Trabajo Social, Guardería y Documentos, mientras se prepara la validación de Psicología y la persistencia de Evolución. Tercero, completar las pruebas funcionales de Albergue y el ciclo de correcciones. Al preparar los datos, reservar un fixture independiente por transición final, un caso infantil vinculado, un expediente ajeno, un PDF versionable y una estancia con salida pendiente. Consultar [los contratos entre frentes](INTEGRACION_MODULOS.md#frente-c--dependencias-para-integrar-los-módulos) y [las decisiones del equipo](DECISIONES_Y_DUDAS.md).

**Punto de entrega funcional a Seguridad.** Cada flujo habilitado tendrá al menos un recorrido React → HTTP → PostgreSQL con cuentas y datos sintéticos y un escenario HTTP repetible con Newman/MCP. Se comprobarán datos reabiertos, paginación y proyección cuando correspondan, transición, versión, firma, auditoría y ausencia de cambios ante rechazo. Preparar al menos un caso válido y uno de error funcional por flujo. Las rutas cerradas conservarán su barrera y se entregarán con evidencia del servicio o repositorio cuando el contrato de negocio esté aprobado. Registrar por operación la capa verificada y las dependencias abiertas en `VERIFICACION_CALIDAD.md`.

**Continuidad de B.1.** A partir de esa evidencia, completar la política y la prueba HTTP positiva de las rutas pendientes conforme a D-25. Ampliar la matriz con cuenta sin sesión o capacidad, área o expediente ajenos, autoría, asignación, referencia, vigencia, estado y acceso directo. Mantener las decisiones D-03, D-05, D-26, D-28, D-29, D-30 y los puntos pendientes de D-31 asociados a los flujos que afectan.

#### Tarea C.2 — Guion de prueba en navegador para Atención

Ejecutar tras la preparación E.1 con API y React conectados al mismo PostgreSQL desechable. Antes de probar escrituras, comprobar el caso de A.1 que crea una Ficha Inicial confirmada y vuelve a encontrarla por nombre o DPI/CUI. Registrar qué rutas están habilitadas en Swagger. Usar cuentas con las capacidades vigentes y separar los expedientes de confirmación, descarte, corrección y egreso. Los historiales sembrados de D-24 sirven de regresión de lectura.

| Orden y frente | Trabajo que se puede refactorizar | Prueba manual y resultado esperado |
| --- | --- | --- |
| 1. Contexto de Atención y A.1 | Reutilizar la búsqueda de Beneficiarias y resolver el expediente y el niño desde sus identificadores persistidos. Mantener separadas la identidad vigente y la fotografía de la atención. | En **Beneficiarias**, buscar la misma persona ficticia por nombre y DPI/CUI. Abrir el perfil, entrar al módulo de área y comparar nombre, expediente y niño seleccionado. Cambiar a otra beneficiaria y verificar que el editor y el listado muestran su contexto. |
| 2. Medicina | Alinear los editores con el motor común y el contrato histórico de D-27. Revisar validación por variante, versión y recuperación del editor. | Abrir desde el perfil Medicina de mujer, adolescente y niñez, con un niño vinculado en el caso infantil. Crear borrador, guardar, regresar al listado, reabrir y confirmar. Verificar detalle, edad al atender y firma. En dos pestañas, guardar en una y enviar la versión anterior desde la otra. Debe aparecer el conflicto y prevalecer el guardado vigente. |
| 3. Ficha Legal y Trabajo Social | Completar persistencia y reconstrucción de los campos aprobados, y conectar la derivación interna al catálogo vigente. Separar la escritura de Hoja de Referencia y el resumen público de Social que siguen cerrados. | Repetir crear, guardar, recargar y confirmar una **Ficha Legal** y una **Ficha Social**. Dejar un campo obligatorio vacío y confirmar que se conserva el borrador. En Legal, elegir un destino de derivación y comprobar que queda asociado al expediente y al área. Si la escritura carece de pantalla, verificarla con Newman sobre la ruta habilitada. |
| 4. Guardería | Consolidar el contexto de madre, niño y formulario, el manejo de responsables y el historial. Trabajar paternidad sólo en los casos ya definidos. | Abrir la madre sintética, seleccionar al niño correcto, iniciar la ficha y guardar. Intentar confirmar sin responsable, agregar el responsable requerido y confirmar con Coordinación. Reabrir el historial y comprobar el niño y la firma. En el expediente de control sin asignación, comprobar que aparece el historial confirmado con inscripción deshabilitada. El recorrido con los tres roles de D-31 se entrega a B con la discrepancia de matriz identificada. |
| 5. Documentos | Completar la carga y anulación sobre el contrato vigente por expediente y área, con trazabilidad de versiones. | Desde **Documentos**, cargar un PDF ficticio, descargarlo y abrirlo. Cargar una segunda versión, consultar las dos y anular la que indique el caso de prueba. Verificar su estado y el historial. Intentar cargar un archivo inválido y comprobar que el listado sigue igual. Comparar la huella del PDF descargado con la del archivo de prueba. |
| 6. Psicología | Completar la validación confirmada de mujer y niñez, incluida la persistencia del examen mental. Mantener identificado el resumen familiar pendiente de D-28. | Abrir ambas pantallas, crear un borrador, guardar el examen mental y volver al listado. Reabrir y verificar el contenido guardado. Cuando la validación esté integrada, intentar confirmar un caso incompleto y uno completo. Comprobar error y conservación del primero y firma del segundo. |
| 7. Albergue | Repetir la búsqueda de ingreso con A. Verificar el modelo de estancia, salida identificada, retorno, egreso e inscripción de nacimientos en los flujos aprobados. | En **Ingreso**, localizar la ficha confirmada y seleccionar el expediente. En una estancia de prueba, registrar una salida con persona identificada e intentar egresar mientras sigue pendiente. Registrar el retorno, completar el egreso disponible y revisar el historial. Usar otra estancia activa para nacimiento. En las rutas cerradas, registrar el rechazo HTTP y verificar el efecto esperado del servicio o repositorio con PostgreSQL. |
| 8. Hoja Evolutiva y correcciones | Adaptar `entrada_evolutiva` a expediente y área. Conectar solicitud y resolución de correcciones de ficha con el backend existente y conservar la escritura auditada. | En una ficha confirmada, pedir una corrección, cambiar a Coordinación para aprobarla, volver con la solicitante, guardar con motivo, revocar y probar un nuevo guardado. Confirmar que permanece la firma original. En Evolución, preparar listado, alta, corrección y revisión a nivel de servicio hasta resolver D-25. La pantalla positiva se probará al habilitar sus rutas con política aprobada. |

Para cada recorrido, guardar el resultado de pantalla, método y ruta HTTP, código e `idSolicitud` cuando exista, capturista, estado, versión y evidencia de PostgreSQL que aplique. Repetir por Newman los recorridos de las rutas habilitadas. Identificar como bloqueado por política o decisión todo paso que no pueda ejecutarse, y registrar por separado los errores de implementación.

### D. Reportes

#### D.1 — Inventario de fuentes y unidades, 2026-12-10

La primera versión toma fichas iniciales confirmadas creadas dentro del año o mes filtrado en `America/Guatemala`, conforme a D-14. `reporteria_mujeres_periodo` y `reporteria_primera_atencion_periodo` en la migración 045 ya aplican ese criterio. La consulta `reportes-administracion.query.ts` construye los 17 bloques y `ReportsPage.tsx` consume el resultado. El listado usa `ReportesRepository.listarPersonas`. Se revisaron también las ramas remotas `backend/reportes_administración`, `feat/reportes-institucionales` y `feature/reportes-fronted`; sus commits visibles son anteriores al código integrado en esta rama. Reutilizar el contrato y las funciones vigentes, verificando cada indicador con el modelo actual.

| Bloque | Fuente vigente | Unidad que calcula la consulta | Campo de Ficha Inicial o relación | Revisión necesaria |
| --- | --- | --- | --- | --- |
| Mujeres atendidas | `reporteria_mujeres_periodo` | Beneficiarias con ficha inicial confirmada del período | `ficha_atencion.tipo`, `estado`, `creado_en` | Verificar unicidad por beneficiaria. |
| Primera atención | `reporteria_primera_atencion_periodo` | Fichas iniciales confirmadas | `ficha_atencion`, expediente | Conciliar con mujeres únicas si se presenta como personas. |
| Edades | Fotografía demográfica de las mujeres del período | Mujeres por rango y sin dato | `fecha_nacimiento` de fotografía | Confirmar rangos del consolidado. |
| Hijas, hijos y gestación | `reporteria_hijos_periodo`, `reporteria_gestacion_periodo` | Niños vinculados por sexo y fichas con gestación | `nino.genero`, `ficha_atencion.en_gestacion` | Verificar vínculo histórico y tratamiento de sexo sin dato. |
| Estado civil | Fotografía y catálogo `estado_civil` | Mujeres por categoría | `estado_civil_id` | Mostrar sin dato. |
| Escolaridad y alfabetización | Fotografía y `nivel_estudio` | Mujeres por nivel y mujeres alfabetizadas | `nivel_estudio_id`, `alfabetismo` | Mantener indicadores independientes. |
| Ocupaciones | `reporteria_ocupacion_periodo`, catálogo y etiquetas normalizadas | Mujeres por ocupación y grupo | `ocupacion_id`, `ocupacion_otra` | Confirmar clasificación profesional y etiquetas pendientes de revisión. |
| Etnias | Fotografía y catálogo `etnia` | Mujeres por grupo | `etnia_id`, `etnia_otra` | Confirmar agrupación «Otro» y sin dato. |
| Nacionalidades | Fotografía y `pais` | Mujeres por país | `nacionalidad_pais_id` | Verificar sin dato. |
| Procedencias | Fotografía y geografía | Mujeres por país, departamento o municipio | `pais_origen_id`, `departamento_origen_id`, `municipio_origen_id` | Verificar regla de agrupación de Quetzaltenango. |
| Áreas de residencia | Fotografía y `foto_categoria_residencial` | Selecciones de categoría residencial | `pais_residencia_id` y categorías de fotografía | Una mujer puede aportar varias selecciones; total no es suma de mujeres. |
| Origen de referencia | `ficha_atencion.origen_referencia_id`, catálogo | Fichas por origen | `origen_referencia_id` | Confirmar sin dato y subtotales por categoría. |
| Personas agresoras | `agresores_ficha_atencion`, `relacion_agresor` | Vínculos de agresor activos | `relacion_agresor_id` | Varias personas por ficha; confirmar agrupaciones. |
| Tipos de violencia | `ficha_atencion_tipo_violencia`, catálogo | Selecciones activas | `tipo_violencia_id` | Varias selecciones por ficha y detalle «Otra». |
| Motivos de visita | `ficha_atencion_motivo_consulta`, catálogo | Selecciones activas | `motivo_consulta_id` | Varias selecciones por ficha. |
| Referencias externas e internas | `ficha_referencia_recomendada`, catálogos | Referencias activas por destino | `referencia_externa_id`, `referencia_interna_id`, `sin_referencia_externa` | Confirmar semántica de «Ninguna» y duplicados. |
| Primera atención | Acción realizada en «Entrevista y cierre» | Acción registrada en una ficha inicial confirmada del período | `ficha_atencion.acciones_iniciales` y `otra_accion_inicial` | La opción «Otra» conserva la descripción en la ficha y suma una selección en el consolidado. |

El SQL devuelve 17 claves de primer nivel, cotejadas con `AdministrationReport` en `frontend/src/modules/reportes/reportes-api.ts`. Hijas, hijos y gestación comparten una clave que también incluye el conteo sin clasificar. Referencias internas y externas tienen una clave cada una. El listado de seguimiento usa otra consulta y queda fuera de esta población.

**Diferencias verificadas en el código**

- La página «Entrevista y cierre» de Ficha Inicial incluye «Seguimiento inmediato → Acciones de seguimiento» como texto libre. «Motivo de consulta» registra por qué se acudió. Para desglosar acciones realizadas por categoría hacen falta un dato estructurado y una definición aprobada de las categorías. El texto de la entrevista aporta contexto al registro.

- La cohorte vigente devuelve una ficha por expediente. El tablero cuenta sus filas con `count(*)`. Si una beneficiaria puede tener más de un expediente en el período, se debe comprobar la cardinalidad antes de presentar el resultado como mujeres únicas. La consulta de primera atención devuelve fichas.
- El consolidado y ambos listados usan la edad al último día incluido (`fin_exclusivo - 1`) que devuelve la función de período.
- La migración 058 registra las acciones del primer contacto. Se probó en PostgreSQL que «Otra» cuenta en el bloque 17 y que los motivos, borradores y entradas evolutivas quedan fuera de ese conteo.
- Queda por completar la opción abierta en los catálogos de captura que carecen de ella. Revisar por campo el código de catálogo, la persistencia y reapertura del texto y su tratamiento en el reporte. El alcance requiere especial atención en estado civil, origen de referencia, motivo de visita y destinos.
- El SQL y la API ya exponen recuentos de `sinDato` en edad, estado civil, escolaridad, ocupación y etnia. Nacionalidad y procedencia excluyen filas sin país de la agrupación. La presentación de ausencias debe comprobarse por bloque.

**Secuencia del bloque D.** Primero conciliar las revisiones de la tabla con D-06 y D-14. Después adaptar SQL, listados y contrato web para las unidades aprobadas. Finalmente probar 17 bloques, filtros, cero resultados, ausencia de datos y permisos en PostgreSQL y HTTP con casos sintéticos. Registrar resultados en `VERIFICACION_CALIDAD.md`.

- [ ] Identificar la fuente y unidad de conteo de cada uno de los 17 bloques, incluyendo acciones; documentar los campos de Ficha Inicial que los alimentan y elevar ambigüedades a D-06/D-14.
- [x] Limitar consolidado, MINGOB y listado anual a Fichas Iniciales confirmadas, filtrando por fecha de creación según decisión vigente. Seguimiento queda fuera hasta su definición.
- [x] Incorporar `Sin dato`, alfabetización separada de escolaridad, hijas e hijos de cualquier edad y conteo de gestación conforme a las decisiones recibidas.
- [x] Incorporar y probar la clasificación de edad de MINGOB. La pantalla muestra las cuatro columnas con etiquetas de referencia e intervalos internos 0–15, 16–30, 31–60 y 61 o más. La edad ausente se indica por separado. El consolidado de Administración usa sus 13 intervalos propios.
- [x] Definir columnas y numeración del listado anual y MINGOB. Ambos admiten filtros por año y mes, impresión y exportación Excel XML/PDF. Dirección y Administración general tienen capacidades independientes de consulta, impresión y exportación.
- [x] Comparar totales y filas con datos sintéticos confirmados en PostgreSQL, incluidos cero resultados, fechas límite, valores ausentes y permisos. Reproducir con `scripts/test-reportes.ps1`.
- Cierre: matriz de indicadores con fuente y casos de prueba, resultados conciliados y permisos probados.

#### Tarea D.1 — Conciliar cifras y probar reportes antes de Seguridad

La aplicación ya tiene **Tablero**, **Consolidado institucional** y **Mingob**, filtros de año y mes, listado con cursor y API de Valores Otros. El repositorio del consolidado usa `reporteria_mujeres_periodo`. D-14 acota esta entrega a Fichas Iniciales confirmadas y al filtro por fecha de creación. La pantalla no ofrece Seguimiento y el servicio lo deniega. El trabajo previo a Seguridad es verificar los cálculos y su presentación con las capacidades existentes.

| Orden | Trabajo que se puede refactorizar | Prueba manual y resultado esperado |
| --- | --- | --- |
| 1. Fuente y período | Documentar por indicador la tabla, campo, unidad de conteo y regla confirmada. Unificar los cortes de mes y año en `America/Guatemala` y validar cursor y filtros. Preparar una ficha confirmada dentro del mes, otra en el mes distinto y casos de borrador y seguimiento. Diferenciar fecha de creación de fecha de atención. | Con una cuenta con `consultar:reportes_institucionales`, abrir **Reportes → Consolidado institucional**. Consultar un mes con datos, otro vacío y **Todo el año**. Cotejar los totales con PostgreSQL. Confirmar que cuentan las Fichas Iniciales confirmadas por creación y que el cambio de mes mueve las cifras esperadas. |
| 2. Proyecciones y listado | Conciliar los indicadores aprobados y las categorías confirmadas con la fotografía de la Ficha Inicial. Revisar deduplicación, `Sin dato` donde corresponda y listado MINGOB. | Abrir **Tablero** y **Mingob**. Comparar filas y totales del mismo período contra el fixture esperado. Cambiar filtros y usar **Cargar más** cuando haya varias páginas. Comprobar que se conservan filtros, aparecen filas únicas y un período vacío se explica en pantalla. |
| 3. Valores Otros | Mantener la agrupación normalizada y la actualización auditada de etiquetas con `gestionar:categorias_aprobadas`. | Consultar y cambiar una etiqueta sintética por Newman o Swagger con la cuenta habilitada. Recargar la consulta y comprobar etiqueta, versión y auditoría. Cuando exista un control React para esa operación, repetirla desde esa pantalla. |
| 4. Regresión y alcance | Automatizar en Newman los filtros válidos e inválidos, los límites de fechas y la actualización de etiquetas. Mantener D-06/D-14 como fuente para rangos, acciones, columnas, numeración, impresión y exportación aún por confirmar. | Registrar una conciliación por indicador aprobado con recuento esperado, API y pantalla. Dejar identificados los indicadores pendientes de definición y las salidas de impresión o exportación que dependan de una aprobación. |

**Punto de entrega a Seguridad.** Entregar un conjunto de datos y cifras reproducible, consultas de año y mes conciliadas, listado MINGOB probado y evidencia de Valores Otros. B verifica después los permisos de consultar, gestionar etiquetas, imprimir y exportar por separado conforme a la matriz y a los contratos aprobados.

### E. Migraciones, datos y operación

- [ ] Conciliar el estado real de los ambientes con el manifiesto y completar la evidencia de 045/046 reportadas como aplicadas. Registrar cada ejecución futura conforme a D-01.
- [ ] Revisar las garantías de 046 con registros históricos, relaciones compartidas, concurrencia, borradores creados por cuentas inactivas y actor automático; documentar limitaciones antes de integrarla con A/B.
- [ ] Completar y probar la semilla sintética de perfiles y Fichas Iniciales confirmadas en laboratorio; verificar repetición y datos para reportes. Evitar cuentas o datos de demostración en la base institucional.
- [ ] Preparar instalación institucional vacía con catálogos funcionales, geografía, roles y permisos; crear la primera cuenta administrativa mediante el procedimiento auditado aprobado. La base histórica se conserva sin traslado automático.
- [ ] Definir y probar bucket privado, enlaces, validaciones, retención y recuperación pendientes de D-03.
- [ ] Preparar producción en DigitalOcean y pruebas en Render/Neon según la propuesta recibida. Cerrar D-07 para responsabilidades, ubicación y frecuencia de copias, pérdida aceptable y recuperación; ensayar restauración.
- Cierre: inventario y bitácora por ambiente, despliegue reproducible, respaldo y restauración comprobados.

#### Tarea E.1 — Laboratorio repetible y ensayo local de restauración

El repositorio ya tiene el manifiesto ordenado, las semillas de cuentas y escenarios, y almacenamiento privado local de PDF mediante `DOCUMENTOS_DIR`. Preparar el laboratorio reproducible de A, C y D. Mantener las operaciones de laboratorio vinculadas a la base local identificada en `.env` y registrar por separado el estado de cada ambiente según D-01.

| Orden | Trabajo que se puede refactorizar | Prueba operativa y resultado esperado |
| --- | --- | --- |
| 1. Instalación limpia | Revisar `pnpm run check:migrations`, obtener el orden con `node scripts/listar-migraciones-instalacion.cjs` y contrastar esquema base, migraciones y objetos resultantes con el manifiesto. | Crear una segunda base PostgreSQL desechable desde cero y aplicar esquema base y manifiesto en el orden indicado. Arrancar la API y abrir Swagger y React. Verificar acceso a catálogos, login con cuenta sintética y una consulta del perfil. Registrar versión, destino local, inventario y resultado. |
| 2. Semillas y repetición | Usar el inicializador existente y completar sólo los datos sintéticos necesarios para las transiciones y períodos de A, C y D. Conservar el lote privado original fuera de Git. | Ejecutar la semilla en el laboratorio y repetirla con el mismo lote. Comparar identificadores y totales de cuentas, expedientes y fichas. Iniciar sesión con una cuenta conocida. Verificar que está disponible el historial D-24 y el fixture con las cifras esperadas de Reportes. |
| 3. Datos y PDF tras reiniciar | Revisar la configuración local y la correspondencia entre metadatos y archivos privados. Mantener identificados por separado la base y el directorio documental. | Cargar un PDF ficticio y anotar su huella. Reiniciar API y React, volver a entrar al mismo expediente y descargarlo. Comprobar huella, versiones y auditoría. Revisar que actualizar o anular un documento conserva las versiones previstas. |
| 4. Respaldo y restauración | Preparar respaldo local de PostgreSQL y copia del directorio privado de PDF. Restaurar a un destino local separado y ajustar su configuración para la prueba. Registrar los pasos y el tiempo observado. | Arrancar la API contra la copia restaurada y abrir React. Comparar conteos, abrir una Ficha Inicial y su historial, consultar los mismos totales de Reportes y descargar un PDF con la huella esperada. Verificar que el expediente probado y su auditoría están presentes. |
| 5. Conciliación por ambiente | Comparar inventario e historial verificable de migraciones, incluidas 045/046 y sus antecedentes, y documentar diferencias según D-01. | En cada ambiente autorizado, cotejar por lectura manifiesto, hashes registrados y objetos esperados. Registrar diferencias antes de programar una intervención. Proveedor de archivos y operación de despliegue quedan sujetos a D-03 y D-07. |

**Punto de entrega a Seguridad.** Entregar una instalación local reproducible, datos sintéticos que permitan repetir A/C/D, resultado del manifiesto y una restauración comprobada de PostgreSQL y PDF. Las decisiones de proveedor, retención, privilegios de despliegue y operación compartida se coordinan con B y E según D-01, D-03 y D-07. Guardar los resultados de pruebas en `VERIFICACION_CALIDAD.md`; la bitácora de migraciones aplicadas a un ambiente corresponde a `HISTORIAL_DOCUMENTAL.md`.

### F. Integración y aceptación

- [ ] Mantener pruebas de contrato entre A/B y entre módulos; cubrir errores, sesión vencida, conflictos, concurrencia y auditoría transaccional.
- [ ] Ejecutar pruebas de PostgreSQL con datos sintéticos y `pnpm run check`; registrar resultados y fallos reales en `VERIFICACION_CALIDAD.md`.
- [ ] Verificar cada rol en navegador, menú, URL directa y API con casos positivos y negativos. Incluir usuarios con varias asignaciones y vencimiento de Digitalización.
- [ ] Validar recorridos por área, recuperación de cuentas, documentos, reportes, impresión y exportación en computadoras y navegadores acordados.
- [ ] Resolver las decisiones institucionales pendientes de D-02 a D-09 y D-14 que afecten el despliegue. Registrar aprobación y responsables en `DECISIONES_Y_DUDAS.md`.
- [ ] Ensayar respaldo, restauración y plan de despliegue; completar capacitación y aceptación del equipo responsable.
- Cierre: sin errores inesperados en flujos esenciales, permisos probados por caso, reportes conciliados, restauración demostrada y aceptación institucional registrada.

### Coordinación diaria

1. Antes de comenzar, cada persona anota responsable y tarea en este tablero y comunica cualquier archivo compartido que vaya a cambiar.
2. A y B acuerdan primero el contrato de identidad y autorización; los cambios a DTO, errores, migraciones y catálogos se revisan con sus consumidores.
3. Cada entrega indica alcance, dependencia, pruebas y estado. La evidencia de QA va en `VERIFICACION_CALIDAD.md`; la integración en `INTEGRACION_MODULOS.md`; las decisiones en `DECISIONES_Y_DUDAS.md`.
4. No editar una migración aplicada. Si una regla requiere esquema adicional, preparar una migración nueva y coordinar su numeración, prueba aislada y registro D-01.
5. Antes de integrar, revisar cambios y pruebas de ambas ramas; registrar cada entrega que se confirme y publique en `HISTORIAL_DOCUMENTAL.md`.

## Estado actual

Revisión del 2026-12-15 sobre `refactorizacion/modulos-atencion` en `6795b99`, después de integrar el PR #67 de Ficha Inicial. Los avances recientes se concentran en la captura de Admisión, la regresión local de Atención y el control de autorizaciones vencidas. Los seis frentes conservan criterios de cierre pendientes.

| Frente | Completado y verificado | Qué falta para cerrar |
| --- | --- | --- |
| **A. Admisión** | El backend guarda y reabre las ocho páginas estructuradas. En PostgreSQL local se probaron la confirmación de servicio con firma, la unicidad del DPI/CUI y la inactivación y reactivación auditadas. Secretaría consultó sus fichas firmadas por HTTP con paginación y aislamiento por cuenta. La interfaz incorpora una casilla «Otro» junto al selector que conserva el detalle al reabrir. Las pruebas dirigidas también verificaron que al cambiar a documento alternativo se envía `OTRO` sin arrastrar el DPI ingresado. | Acreditar el recorrido completo de alta, guardado de las ocho páginas, reapertura y confirmación desde React hasta PostgreSQL. Probar en ese recorrido el descarte manual propio, el aviso y los errores de versión, y resolver con B/E la identidad autorizada del descarte automático de D-16. Repetir los controles de estado del expediente desde la interfaz con sesión real. |
| **B. Seguridad** | Guardias globales, denegación por defecto, capacidades por rol principal o adicional, auditoría con actor autenticado y firma por cuenta. Hay evidencia local de apertura, renovación y cierre de sesión, accesos por caso y consultas de Coordinación bajo D-24. Legal y Social rechazaron por HTTP con 403 una corrección vencida y conservaron la versión de la ficha en PostgreSQL. | Completar B.1 por operación con casos de área y expediente ajenos, asignaciones vencidas, múltiples roles y URL directa. Resolver con A/C el contexto y las correcciones de D-25. Definir y verificar el segundo factor, la recuperación y el alta auditada del primer administrador dentro de D-02, incluida la política de sesiones al vencer Digitalización. |
| **C. Atención** | Se comprobaron captura y confirmación de fichas Legal y Social en navegador; Medicina en sus tres variantes por HTTP; Guardería con responsables, firma y paternidad con identidad conocida; y egreso auditado de Albergue. La lectura interna de Evolución para Social y los flujos documentales tienen evidencia local. El 2026-12-13 pasaron tres regresiones reversibles en Docker para Medicina, Albergue y responsables de Guardería. Se alinearon consultas del arnés con el área derivada y la fotografía del esquema vigente. | Completar los recorridos pendientes detallados debajo y repetir permisos por rol en las rutas afectadas. |
| **D. Reportes** | Consolidados y listados anual y MINGOB filtran por fecha de creación de Ficha Inicial confirmada. Los listados admiten impresión y exportación Excel XML/PDF. El bloque 17 lee la acción inicial de la 058. En PostgreSQL desechable se conciliaron períodos, filas y totales con datos sintéticos y se verificaron los permisos del controlador. | Completar la aceptación con sesiones reales de Dirección y Administración en navegador, incluida impresión y exportación. Cerrar la conciliación por indicador y la cardinalidad de mujeres por beneficiaria, cotejar las etiquetas MINGOB con su formato y verificar Valores Otros. Completar el tratamiento de «Otro» en los campos de captura pendientes bajo D-06 y D-14. |
| **E. Datos y operación** | Existe un laboratorio reproducible con esquema, manifiesto y semillas sintéticas. El inventario vigente valida 56 migraciones y el plan limpio incluye 54 scripts. El ensayo de Admisión del 2026-12-15 pasó sobre PostgreSQL local desechable con el esquema consolidado. La aplicación de 045/046 está registrada para Neon aislado. | Conciliar hashes y objetos por ambiente conforme a D-01, completar el ensayo de descarte con concurrencia y actor automático, y verificar la repetición de semillas con la versión vigente. Demostrar respaldo y restauración de PostgreSQL y PDF en un destino separado. Resolver almacenamiento, retención, despliegue y operación con D-03 y D-07. |
| **F. Integración y aceptación** | En `6795b99` pasó `pnpm run check` con 234 pruebas de backend, 325 de frontend y ambas compilaciones. Pasaron además cinco pruebas de Admisión en PostgreSQL desechable, incluida la consulta de Secretaría y el ensayo B.1. Se omitieron ocho pruebas de backend y tres de frontend. | Consolidar las pruebas cruzadas por rol, navegador y API sobre el mismo esquema; documentar los recorridos omitidos y completar restauración, capacitación y aceptación institucional. |

### Pendientes de Atención por recorrido

- **Medicina y Psicología.** Repetir la captura de Medicina desde el navegador. En Psicología se verificaron guardado y control de versión, pero la confirmación de ambas variantes sigue pendiente. Resolver la validación de D-04, la proyección familiar de D-28 y el acceso al catálogo clínico de D-32. La fotografía de identidad de las altas de área sigue en D-33.
- **Legal, Social y Evolución.** Repetir el flujo de derivación interna y validar la escritura de Hoja de Referencia con sesión autorizada. Recuperar el resumen público de Social y adaptar las rutas públicas de Evolución a expediente, área y niño según D-25. Completar la interfaz de correcciones y ampliar la comprobación de vencimiento a otros roles y áreas.
- **Guardería.** Falta verificar con los tres roles el recorrido de búsqueda de madre, alta y consulta completa de Ficha Inicial y confirmación reservada a Coordinación. D-30 mantiene pendiente la paternidad sin nombre y el manejo de identidad compartida. D-31 cubre la integración con Admisión.
- **Albergue.** Revalidar el ingreso desde el navegador con la búsqueda vigente de Admisión. Quedan por confirmar el alcance del personal operativo y la salida sin persona identificada de D-26.
- **Documentos.** La carga y descarga de PDF y el versionamiento y anulación por HTTP se verificaron localmente. La suite HTTP integral más reciente pasó 2 de 12 escenarios. Su arnés carece de sesión autorizada y recibió principalmente 401, con fallos dependientes. Falta adaptar el arnés al contrato de Seguridad, repetir la prueba positiva completa y verificar la segunda versión desde React, la auditoría de descarga y el alcance documental de Guardería de D-29. El almacenamiento institucional depende de D-03.

La entrega de A.1 y los recorridos de C con casos persistidos permiten ampliar B.1. La aceptación de F requiere además la conciliación de D y la restauración de E. La evidencia local y sus límites constan en [Verificación y calidad](VERIFICACION_CALIDAD.md). Los registros por ambiente constan en [Historial documental](HISTORIAL_DOCUMENTAL.md).

## Convenciones para reconstrucción o mejora

- Conservar rutas, contratos públicos, paginación, control de versión y
  respuestas de error salvo decisión explícita que los cambie.
- Mover persistencia simple a repositorios TypeORM; conservar SQL parametrizado
  sólo si JSONB, CTE, bloqueos, funciones PostgreSQL o proyecciones complejas lo
  justifican. Registrar la justificación por código y prueba, no en un informe nuevo.
- Extraer interfaces públicas para leer datos de otro módulo; no importar sus
  repositorios privados ni duplicar sus consultas.
- Mantener auditoría y datos relacionados dentro de la transacción que realiza
  la mutación. Los contextos de ensayo no son sustitutos de autorización real.
- Toda brecha de modelo, campo, estado, permiso o regla se registra como `D-XX`
  en `DECISIONES_Y_DUDAS.md` y se consulta al equipo antes de implementarse.

## Criterios de cierre técnico

Un módulo sólo puede declararse listo para integración cuando conserva sus
contratos, tiene pruebas pertinentes, compila, no depende de datos reales ni de
un ambiente local abierto, y sus migraciones o dependencias externas se han
verificado para el ambiente destino. La publicación se registra en el historial;
la disponibilidad de producción requiere además las decisiones operativas
pendientes.

## Revisión local de Albergue y Documentos — 2026-11-18

Base de ensayo: main `1bf827f7f344f7813ef1561078d3d6380adea833`, descargada antes de la instrucción de no operar Git. La revisión inicial se realizó localmente; Eduardo autorizó después publicar únicamente Albergue y Documentos en sus ramas normales. No se autoriza fusionar main ni operar la BD compartida.

### Qué contenía el trabajo y qué se conservó

Albergue ya implementaba panel, ingreso de beneficiaria e hijos seleccionados, estancia única activa, salidas temporales, retornos, egreso definitivo, nacimiento excepcional vinculado al expediente y un historial de eventos. El frontend tiene vistas propias de panel, ingreso, movimientos, cierres, nacimientos e historial. Documentos ya era el módulo único para PDFs: valida el archivo real, lo almacena en privado, lo asocia a un formulario, conserva versiones, lista y filtra por área, permite consultar bytes y anula sin borrar. Se conservan esas rutas y sus contratos; no se creó una agrupación por integrante.

No fue necesario descartar los flujos que ya funcionaban. La deficiencia técnica principal era la persistencia dentro de servicios. Albergue ahora tiene un servicio de casos de uso, un repositorio de escritura y otro de consultas. Documentos separa servicio de consulta/descarga, servicio de validación/almacenamiento de bytes y repositorios de metadatos/registro de carga. Las entidades nuevas sólo mapean tablas que ya existían; no se añadió ni modificó DDL.

Las consultas simples de documentos, áreas, inscripción, expediente, beneficiaria y catálogo usan TypeORM. Las escrituras simples de documentos, estancias, movimientos, hechos de Albergue e hijos usan repositorios o QueryBuilder de TypeORM. El SQL restante está parametrizado en repositorios: proyecciones JSONB, agregados, CTE recursivo de versiones, consultas con bloqueo de relaciones, reloj institucional y contexto auditado de PostgreSQL. No hay `query`, QueryBuilder ni acceso a repositorios en controladores o servicios de estos dos módulos.

Las mutaciones conservan el mismo EntityManager, bloqueos y auditoría dentro de su transacción. El evento de egreso conserva su motivo en el contexto auditado. La identidad técnica de Albergue se deniega en producción. Los DTO comunes ya no se importan desde Evolución. Se reutilizan las entidades públicas de Beneficiarias y Niños, sin modificar esos módulos ni copiar su captura. Las consultas compuestas del panel de Albergue leen la misma instantánea para evitar mezclar lista y conteo.

En React se conserva el transporte `apiRequest`, el error público y el QueryClient institucional. Las mutaciones de Albergue explicitan que no se reintentan. Documentos usa `useMutation` para carga/anulación y un bloqueo inmediato entre eventos, manteniendo progreso, cancelación y protección ante resultado incierto. La transferencia binaria conserva XHR/fetch porque entrega progreso y bytes; no es otro motor de formularios ni otra implementación de Documentos.

Las transacciones extensas permanecen juntas en el repositorio de escritura porque el ingreso, los vínculos infantiles y su evento deben confirmar o revertir juntos. El repositorio de lectura está separado; los umbrales de tamaño se revisaron como señales, sin dividir transacciones por cantidad de líneas.

### Límites que esta revisión no convierte en reglas

La autenticación/autorización productiva y almacenamiento definitivo siguen pendientes (D-02 y D-03). Eduardo confirmó en D-13 que los PDF no requieren aprobación. Se retiran los pendientes y filtros de revisión del flujo operativo; la carga válida queda vigente de inmediato. Las columnas históricas de revisión no se utilizan para autorizar el documento ni se alteran migraciones. El endpoint heredado de salidas pendientes devuelve un arreglo sin paginación; cambiar esa respuesta exige revisar sus consumidores. La escritura de hoja evolutiva sigue fuera de este cambio. Son límites explícitos; las pruebas locales no acreditan preparación productiva completa.


### Alcance de publicación

Cada rama incluye la base mecánica común y únicamente la reconstrucción de su módulo. El espaciado de Legal, Social y Guardería permanece local y queda fuera de esta publicación. Documentos sí lleva su propio ajuste de espaciado. Las entidades nuevas mapean tablas existentes; no se cambian migraciones.
