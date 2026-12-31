# Informe de QA — Grupo 4, segunda ronda

**Versión local:** `1f43bb0`

## Resumen de cierre

La segunda ronda reúne 33 hallazgos y solicitudes de mejora del grupo 4, del 30 al 31 de diciembre de 2026. Los principales bloqueos afectan la creación de fichas de área, el guardado de la Ficha Inicial y el acceso de los roles de coordinación a sus módulos. También se documentaron mejoras de validación por paso, indicación de campos obligatorios, recuperación de borradores y tableros de reportes por área.

La auditoría local comparó 138 opciones de catálogo y verificó cinco discrepancias contra las migraciones. Pasaron 64 pruebas de admisión y siete pruebas de Medicina infantil con API simulada. Los resultados locales y las verificaciones pendientes en el ambiente de QA se indican en cada hallazgo.

## QA-01 — Datos numéricos para el «usuario de wug»

- Requisito reportado: el «usuario de wug» solo puede tener datos numéricos.
- Evidencia de contexto: la captura muestra Reportes institucionales → MINGOB con el rol Directora. El campo o dato específico al que se refiere el requisito no está identificado en la captura.
- Pendiente confirmar si la regla se refiere a los datos visibles para el rol, a una columna del reporte o a un campo de captura. Una vez identificado, verificar el comportamiento con valores numéricos y no numéricos.
- Estado: registrado, pendiente de precisar y verificar.

## QA-02 — País emisor según el tipo de documento

- Pantalla: Nueva Ficha Inicial → Datos iniciales.
- Con DPI/CUI, seleccionar Guatemala automáticamente y bloquear el selector de país emisor. Al cambiar a Pasaporte, habilitar el catálogo de países emisores.
- Verificar que al volver de Pasaporte a DPI/CUI, se restablezca Guatemala aunque antes se hubiera seleccionado otro país. Comprobar que se guarde el país emisor correcto.

## QA-03 — Diferencia entre país de nacionalidad y país de origen

- La segunda captura muestra ambos campos con Guatemala. La tercera muestra Grecia como nacionalidad y Guatemala como origen. La interfaz no explica cómo interpretar esa combinación.
- Definir «País de nacionalidad» como el país de la ciudadanía declarada. Precisar qué significa «País de origen» para la institución, por ejemplo si se refiere al país de nacimiento, y explicarlo en el formulario.
- Revisar qué combinaciones son válidas según esa definición. Una nacionalidad distinta del país de origen puede ser válida. Validar que el departamento y el municipio correspondan al país de origen seleccionado.

## QA-04 — Presentación visual de la sección de acompañante

- Pantalla: Ficha Inicial → Identificación → Persona acompañante.
- La casilla «Hay una persona acompañante» se ve desproporcionada y centrada lejos de su etiqueta. Su tamaño y color difieren del resto del formulario.
- Usar una casilla del mismo tamaño y estilo que las demás, alineada junto a su etiqueta. Agrupar y alinear los campos de nombre, parentesco y DPI/CUI de la persona acompañante.
- Verificar en pantallas anchas y estrechas, con la casilla activada y desactivada.

## QA-05 — La residencia fuera de Guatemala bloquea el avance

- Pantalla: Ficha Inicial → paso 2, «Residencia y contacto». Reproducido al seleccionar Guinea Ecuatorial.
- Resultado observado: los selectores de departamento y municipio se quedan sin opciones, pero siguen marcados como obligatorios. La ficha no permite avanzar.
- Decisión vigente: si el país de residencia es distinto de Guatemala, deshabilitar ambos selectores y dejar de exigirlos para guardar, avanzar y confirmar. Para Guatemala se conservan los selectores obligatorios.
- Verificar el cambio de país en ambos sentidos y comprobar que no se guarden valores de un departamento o municipio seleccionados para un país anterior.
- Estado: reproducido en la segunda ronda, pendiente de corrección y verificación.

## QA-06 — Falta la opción «Otro» en Estado civil

- Pantalla: Ficha Inicial → paso 3, «Datos generales y salud» → «Estado civil».
- Resultado observado: el selector solo ofrece las opciones del catálogo que aparecen en la captura.
- Resultado esperado: agregar «Otro». Al elegirlo, habilitar un campo de texto obligatorio para especificar el estado civil. Guardar ese valor y mostrarlo al reabrir el borrador.
- Estado: registrado, pendiente de corrección y verificación.

## QA-07 — El campo Edad admite valores mayores de 100

- Pantalla: Ficha Inicial, paso 4 de 8, Familia y personas agresoras, sección Personas agresoras, campo Edad.
- Resultado observado: el campo «Edad» permite introducir números muy superiores a 100.
- Resultado esperado: aceptar únicamente edades enteras entre 0 y 100 inclusive. De tres dígitos, solo se admite 100. Aplicar el límite al escribir, pegar y usar los controles del campo, y validarlo al guardar.
- Verificar que 0, 99 y 100 se acepten y que 101, los negativos y los decimales se rechacen.
- Estado: registrado, pendiente de corrección y verificación.
- Evidencia adicional de QA-07: el campo Edad deja introducir -12. Queda por verificar si el guardado lo admite.

## QA-08 — DPI/CUI y fecha de nacimiento de hijas e hijos

- Pantalla: Ficha Inicial → paso 4, «Familia» → «Hijas e hijos».
- DPI/CUI: la captura muestra que se pueden introducir más de 13 dígitos. Limitar a 13 al escribir o pegar. El campo puede quedar vacío. Si se informa, validar exactamente 13 dígitos al guardar y conservar los ceros iniciales.
- Fecha de nacimiento: agregar la opción «Desconocida». Al seleccionarla, permitir guardar sin fecha exacta y habilitar «Edad aproximada». Dejar visible que la fecha está pendiente de actualización.
- Cuando se conozca la fecha de nacimiento, permitir registrarla mediante el flujo autorizado y calcular la edad a partir de esa fecha.
- Estado: registrado, pendiente de corrección y verificación.

## QA-09 — Error interno al guardar Familia y personas agresoras

- El 30/12/2026 a las 23:23:08, PATCH /api/v1/fichas-iniciales/:id/paginas/:pagina devolvió 500 ERROR_INTERNO. Solicitud SOL-6eaebe1d-773f-4fbd-997d-dd98e6ab8f1c. La captura corresponde al paso 4 del borrador #35, versión 8.
- PostgreSQL devolvió 22P02 (invalid_text_representation). Algún valor se intentó interpretar como un tipo cuyo formato no admite ese texto. El guardado del paso incluye datos de personas agresoras y de hijas e hijos. El registro disponible no identifica la columna, el valor ni el tipo que falló.
- Pendiente reproducir con datos ficticios y rastrear el parámetro inválido. Validar el campo antes de persistir y devolver un mensaje que indique qué corregir. Los hallazgos previos sobre Edad y DPI/CUI no establecen la causa del 500.

## QA-10 — Consulta de narrativas de Ficha Inicial devuelve 404

- El 30/12/2026 a las 22:47:28, GET /api/v1/beneficiarias/:id/ficha-inicial/narrativas devolvió 404 REGISTRO_NO_ENCONTRADO. Solicitud SOL-5c56a0c0-f1c0-4838-be7e-6d86bdfe04fa.
- El repositorio busca una Ficha Inicial confirmada y accesible para la cuenta. Verificar si ese expediente tenía una ficha confirmada y si la acción debía estar visible. El log no permite atribuirle una causa común con el 500 del paso 4.

## QA-11 — Presentación de los campos de selección múltiple

- Ejemplo observado: en Ficha Inicial → paso 5, «Violencia», las opciones se agregan desde un desplegable y se muestran debajo como una lista con un enlace «Quitar» por elemento.
- Recomendación visual: recuperar la presentación directa de las opciones y adaptarla a una selección múltiple convencional. Mostrar una casilla por opción, en filas o en una cuadrícula según el espacio, con etiquetas alineadas y estados de selección visibles. La segunda captura sirve como referencia para la distribución y la alineación.
- Aplicar el mismo patrón a «Tipos de violencia», «Objetos o medios de agresión» y otros campos de selección múltiple que usen el mismo componente. Colocar el campo «Especificar otra» junto a «Otra» cuando corresponda.
- Alcance: recomendación visual y de interacción. Se conserva la selección múltiple y el comportamiento de guardado.

## QA-12 — El catálogo rechaza una opción al guardar Hechos de violencia

- El 30/12/2026 a las 23:26:23, Secretaría del grupo 4 recibió 400 DATOS_INVALIDOS al guardar el paso 5 del borrador #35, versión 9. Solicitud SOL-857f33c4-dfc3-4ed2-a732-1db7d7b341b6. La pantalla mostró «La opción no existe en el catálogo».
- El servidor busca los nombres exactos de las opciones seleccionadas. La captura anterior muestra «Violación» como tipo seleccionado. El frontend ofrece ese valor y la migración 036 contiene «Violación sexual». Si se envió «Violación» y QA conserva ese nombre de catálogo, esa diferencia explica el rechazo. «Atención psicológica», visible como motivo de visita, sí figura en la migración.
- Pendiente comprobar el campo de error en la respuesta, el valor enviado y el catálogo de QA. Alinear los valores del formulario con los del catálogo.
- Los errores anteriores ya están registrados en QA-09 y QA-10. El descarte automático de dos borradores fue un mensaje informativo y el registro no lo vincula con este 400.

## Auditoría de catálogos de Ficha Inicial

- Alcance: 138 valores en ocho selectores de Violencia, Riesgo y Referencias. Se compararon los valores enviados por el formulario con las migraciones. Se instaló el esquema de prueba en un PostgreSQL 18 local aislado y se consultaron los valores dudosos y los controles. El servidor local se detuvo al terminar.
- Pruebas existentes: 30 de backend de Ficha Inicial y 34 de frontend de Admisión aprobadas. La comparación adicional detectó cinco discrepancias que esas pruebas no cubrieron.

### QA-12 — Confirmación local y opciones adicionales afectadas

- En «Tipos de violencia», PostgreSQL confirmó que «Violación» no existe y que «Violación sexual» sí existe. También confirmó que «Trata», «Misoginia» y «Femicidio» no existen en ese catálogo de la instalación limpia, aunque el formulario las ofrece. El guardado busca los nombres exactos y devuelve 400 si falta cualquiera de las opciones seleccionadas. «Económica» está disponible como control.
- «Atención psicológica» existe en el catálogo de motivos. Sigue pendiente correlacionar la solicitud original con el valor exacto enviado en QA.

### QA-13 — «Otros» en el vínculo con la persona agresora

- Pantalla: paso 6, «Situación y análisis de riesgo» → «¿Quién la ha estado agrediendo?».
- El formulario envía «Otros», pero PostgreSQL confirmó que el catálogo contiene «Otra relación». Con una persona agresora identificada, el servidor busca el nombre exacto y devolvería «El vínculo no existe en el catálogo». «Mujer» y «Desconocido» sí existen.
- Corrección recomendada: enviar el valor de catálogo «Otra relación», conservar la etiqueta visible acordada y verificar el guardado y la reapertura del detalle libre.

### Controles y seguimiento de QA-09

- El cruce de opciones no encontró diferencias en los otros seis selectores comparados: medios de agresión, factores de riesgo, motivos de consulta, orígenes, referencias internas y referencias externas. En referencias internas, la versión actual ya envía «Área Psicológica» y «Área Social». En externas, «Ninguna» se representa con una lista vacía y «Otra» se procesa como texto libre.
- En el paso 4, «Ingreso mensual» es un campo de texto que se persiste como numeric. PostgreSQL reprodujo 22P02 con «Q 1,500» y «1,500», y aceptó «1500». Es una causa posible de un error del mismo tipo. Falta conocer el valor de la solicitud original para atribuirle el 500.
- La prueba aislada del tipo smallint aceptó -12 y devolvió 22003 para una edad de 12 dígitos. Falta comprobar la validación completa al guardar una edad negativa. El desbordamiento probado tiene un código distinto del 22P02 observado.
- Estado: hallazgos verificados contra la instalación limpia y el código del repositorio. Pendiente comprobar los catálogos desplegados en QA y repetir los guardados desde la aplicación.

## QA-14 — Campos y secciones obligatorias sin indicador visible

- Pantalla: Ficha Inicial → paso 5, «Hechos de violencia» → «Objetos o medios de agresión».
- La etiqueta «Objeto o medio de agresión» no muestra asterisco. Al intentar avanzar sin seleccionar, la sección muestra «Ingresa al menos un dato en esta sección».
- Resultado esperado: mostrar el asterisco en cada campo obligatorio. Cuando la validación exige al menos una respuesta entre varios campos, indicar ese requisito en la sección desde el inicio.
- Revisar los ocho pasos, incluidas las condiciones que vuelven obligatorio un campo, y cotejar los indicadores con las validaciones al avanzar y confirmar. Este hallazgo da seguimiento al reporte de la primera ronda.

## QA-15 — Identificar a quien realizó la entrevista en el cierre

- Pantalla: Ficha Inicial → paso 8, «Cierre» → «Observaciones».
- La pantalla muestra «Nombre de quien entrevista» con el nombre asociado a la cuenta.
- Solicitud: presentar explícitamente la pregunta «¿Quién realizó la entrevista?». Queda por definir si debe mostrar la cuenta actual como dato fijo o permitir identificar a otra persona cuando la entrevista y la captura las realicen personas distintas.
- La cuenta autenticada debe seguir siendo la firma registrada en la base de datos.

## QA-16 — Médico no puede crear un borrador en el expediente

- Rol observado: Médico, grupo 4. En Medicina → «Nueva ficha del área», carga la variante consulta_medica y se muestra «Crear borrador». La interfaz responde «No tienes permiso para realizar esta acción».
- El formulario usa POST /api/v1/beneficiarias/:id/formularios-area. El repositorio verifica autorización vigente del área y asignación vigente al expediente. El rol visible en la sesión por sí solo no acredita ambos requisitos.
- Pendiente confirmar la solicitud rechazada con el log, revisar si el expediente está asignado a la cuenta y repetir con un caso asignado. Si el caso está autorizado, debe poder crear el borrador. Si carece de autorización, la interfaz debe explicar el requisito y ajustar la disponibilidad del botón.
- En esta prueba la variante sí cargó. El bloqueo previo de carga del catálogo se registró en la primera ronda.

### Seguimiento del 30/12/2026 — Registros del proceso Nest 7488

- QA-16, creación de ficha de área: POST /api/v1/beneficiarias/:id/formularios-area devolvió 403 ACCESO_DENEGADO a las 23:41:16 (SOL-abc8c876-b7fa-4e14-88d6-ae41b7aa93cb) y 23:42:15 (SOL-eff9cc8c-608e-4e11-afc3-5e8ab9145dd0). Queda confirmado el rechazo al crear. Falta verificar el permiso efectivo de Medicina y la asignación vigente para identificar la condición que falló.
- Guardado de Ficha Inicial: cinco PATCH /api/v1/fichas-iniciales/:id/paginas/:pagina devolvieron 400 DATOS_INVALIDOS. La ruta parametrizada no permite atribuirlos a una página ni a una validación específica.
  - 23:33:22, SOL-706596d3-b2ce-4590-8400-60ec8634858a.
  - 23:33:28, SOL-5c3643d7-1b51-466b-890d-50cd4e7660b0.
  - 23:33:33, SOL-1db97be8-36be-4394-8e04-1a6a26e784a8.
  - 23:34:26, SOL-cd0b673c-aa76-4bb2-b225-3b978c745794.
  - 23:34:33, SOL-f278e9db-ab51-41e1-9ff3-5628e0756079.
- QA-10, narrativas: GET /api/v1/beneficiarias/:id/ficha-inicial/narrativas volvió a devolver 404 REGISTRO_NO_ENCONTRADO a las 23:38:11 (SOL-31fc454f-ba7d-4e70-9d15-d7afa2e44ea1).
- Inicio de sesión: POST /api/seguridad/login devolvió 401 AUTENTICACION_REQUERIDA a las 23:40:00 (SOL-d45253fc-ec55-4db7-b69c-e53c3304ad2d). El registro no indica la cuenta ni el motivo exacto del rechazo.
- A las 23:31:47, el servidor inició correctamente e informó el descarte automático de dos borradores vencidos. El log no vincula esos descartes con los errores posteriores.

## QA-17 — Médico recibe 403 al consultar Hoja evolutiva

- Rol observado: Médico, grupo 4. Al abrir Hoja evolutiva desde el expediente con el filtro «Área de la sesión», la pantalla abre pero no carga las entradas y muestra «No tienes permiso para realizar esta acción».
- El 30/12/2026 a las 23:42:54, GET /api/v1/beneficiarias/:id/hoja-evolutiva devolvió 403 ACCESO_DENEGADO. Solicitud SOL-9941bdfd-c082-44ee-af2e-d2da9cbae46b.
- Verificar la capacidad de consulta de Hoja evolutiva, el área efectiva de la sesión y el alcance sobre el expediente. Si la cuenta tiene acceso, debe poder consultar las entradas autorizadas. Si se deniega, revisar la visibilidad del acceso y explicar el requisito aplicable.
- Los dos 403 de creación de fichas de área corresponden a QA-16. Falta verificar si comparten causa con este rechazo de consulta.

## QA-18 — Falta la opción de registrar hijas e hijos desde el expediente

- En el perfil compartido del expediente, la sección «Hijas e hijos vinculados» muestra cero registros y no ofrece el botón «Registrar hija o hijo». La captura muestra los accesos de Medicina y Medicina infantil.
- El botón debe estar disponible para las cuentas autorizadas a registrar hijas e hijos en ese expediente. Queda pendiente verificar el rol efectivo, el permiso de registro y el alcance sobre el expediente.
- En la primera ronda se observó un 403 al guardar desde Medicina. En este intento el botón no aparece, por lo que no se pudo probar el guardado.

## QA-19 — Verificar creación de fichas de Medicina infantil con menores vinculados

- La captura de Médico, grupo 4, muestra el aviso «No hay niñas o niños activos para seleccionar» y el botón «Nueva ficha» deshabilitado.
- Pasaron las siete pruebas de MedicineChildPage. Con API simulada, la pantalla excluye registros inactivos, permite seleccionar un registro activo y envía su identificador al crear el borrador. También cubre guardar y confirmar.
- Pendiente en QA con datos ficticios: vincular una hija o un hijo activo, reabrir el expediente, comprobar que sigue vinculado y que aparece en Medicina infantil. Con una cuenta médica autorizada y asignada, crear la ficha, reabrirla y verificar que conserva a la misma persona como sujeto. Comprobar también la confirmación con la referencia y asignación requeridas.

## QA-20 — Error sin identificador al crear un borrador de Ficha Inicial

- Pantalla: Nueva Ficha Inicial → Datos iniciales. Al intentar «Crear borrador y continuar», aparece «No se pudo completar la solicitud. Inténtalo nuevamente» y «Solicitud: no-disponible».
- La prueba muestra DPI/CUI emitido en Guatemala, nacionalidad Barbados y origen Zambia. Departamento y municipio de origen aparecen deshabilitados con «N/A». La captura no establece que esa combinación haya provocado el error.
- El log del 31/12/2026 a las 10:55 muestra el arranque exitoso de Nest, el registro de rutas y el descarte de dos borradores vencidos. No incluye la petición fallida ni su respuesta.
- Pendiente comprobar si la solicitud llegó al servidor, revisar la respuesta HTTP y verificar si el borrador se creó antes de reintentar.

## QA-21 — Psicología también recibe 403 al crear fichas de área

- Con Psicólogo del grupo 4, Psicología carga la variante psicologia_mujer y ofrece «Crear borrador», pero muestra «No tienes permiso para realizar esta acción».
- El 31/12/2026, POST /api/v1/beneficiarias/:id/formularios-area devolvió 403 ACCESO_DENEGADO a las 10:56:56 (SOL-c6c68391-2b3b-4295-a02f-39154d6db3a2) y 10:58:16 (SOL-9233254d-323c-40af-85a5-bbcfb385dbd8). El mismo síntoma está documentado en Medicina en QA-16.
- La matriz del repositorio contempla la gestión de las fichas propias de Medicina y Psicología. El flujo compartido verifica que el permiso esté vigente para el área de la variante y que el empleado tenga una asignación vigente a ese expediente en esa misma área. El 403 público no distingue esas condiciones.
- Verificar con un expediente ficticio asignado a cada cuenta en su área, y comparar con un expediente sin asignación. Si falla el caso asignado, comprobar la matriz instalada, el ámbito efectivo y el área configurada para la variante. Extender la prueba a las demás áreas según sus reglas. Los registros actuales confirman el síntoma en Medicina y Psicología.

## QA-22 — Fecha de atención predeterminada en la ficha de Legal

- Pantalla: ficha de Legal → página 1 de 4, «Partes y fecha».
- Resultado observado: «Fecha de atención» aparece vacía al iniciar la ficha.
- Resultado esperado: precargar la fecha actual de Guatemala al iniciar una ficha nueva y permitir editarla. Al reabrir un borrador, mostrar la fecha guardada.
- Estado: registrado, pendiente de corrección y verificación.

## QA-23 — La Ficha Legal permite avanzar tras editar sin confirmar el guardado

- En un borrador de Ficha Legal, volver a una página anterior, editar un campo y pulsar «Siguiente página». El usuario reporta que puede avanzar sin confirmación posterior a la edición. La captura muestra «Cambios pendientes de guardar» antes de avanzar.
- Verificar si «Siguiente página» guarda los cambios o solo navega. Comprobar que las ediciones se conserven al regresar a la página y al reabrir el borrador.
- Resultado esperado: si los cambios se guardan al avanzar, mostrar confirmación de guardado. Si siguen pendientes, avisar antes de avanzar y permitir guardarlos.
- Estado: registrado, pendiente de verificación.

## QA-24 — La Ficha Legal no indica qué campos son obligatorios

- Pantalla: Ficha Legal → página 1 de 4, «Partes y fecha». Ninguno de los campos visibles muestra el asterisco de obligatorio.
- Resultado esperado: revisar las cuatro páginas y marcar con asterisco los campos que correspondan según las reglas de validación. Mostrar el indicador cuando se cumpla la condición que vuelve obligatorio un campo.
- Pendiente cotejar los indicadores con los requisitos para avanzar, guardar el borrador y confirmar la ficha.

## QA-25 — Error 403 al crear una ficha de área durante la prueba de Legal

- El 31/12/2026 a las 11:07:17, POST /api/v1/beneficiarias/:id/formularios-area devolvió 403 ACCESO_DENEGADO. Solicitud SOL-477aa50e-db11-4210-869c-cb71fda1c94e.
- La interfaz mostró «No tienes permiso para realizar esta acción». El reporte corresponde a la secuencia de pruebas de Ficha Legal. El log de la ruta compartida no identifica el rol ni la variante.
- Revisar el permiso efectivo del área y la asignación vigente al expediente. Los dos 403 anteriores del mismo log ya están registrados en QA-21.

## QA-26 — Recuperación de borradores de la Ficha Legal

- El usuario reporta que al salir de la Ficha Legal pierde lo capturado. El editor mantiene los cambios en memoria hasta que «Guardar borrador» recibe una respuesta exitosa. «Nuevo borrador» también aparece antes del primer guardado.
- Si el alta recibe el 403 de QA-25, ese intento no crea un borrador nuevo. Tras un guardado exitoso, buscar la ficha en Legal → listado del expediente, con la cuenta autorizada.
- Verificar que el borrador guardado aparezca en el listado, conserve los datos al reabrirse y que al salir con cambios pendientes se advierta de la posible pérdida.

## QA-27 — Trabajo Social muestra los errores al final de los cinco pasos

- Resultado reportado: el formulario permite avanzar con campos pendientes y muestra los errores al finalizar el quinto paso. Las etiquetas no distinguen los campos obligatorios de los opcionales.
- Resultado esperado: marcar desde el inicio los campos obligatorios y los opcionales. Al pulsar «Siguiente», validar la página actual, señalar junto a cada campo qué falta o qué se debe corregir y bloquear el avance hasta resolver los errores.
- Verificar los cinco pasos, incluidos los campos que se vuelven obligatorios según otra respuesta.
- Estado: registrado, pendiente de corrección y verificación.

## QA-28 — Trabajo Social rechaza el formato de Coordinación con otras áreas

- En la secuencia de pruebas de Trabajo Social, POST /api/v1/beneficiarias/:id/formularios-area devolvió 400 DATOS_INVALIDOS el 31/12/2026 a las 11:11:06 (SOL-1e808a95-7378-4669-8b70-14fe588060c7) y 11:12:41 (SOL-01843652-2885-4eac-bd45-42f0bb6c5c7e).
- La captura muestra texto introducido en «Coordinación con otras áreas» y el mensaje «Revisa el formato de este campo». El servidor espera un identificador de área existente en areaCoordinacionId. El campo es opcional. Un nombre escrito a mano incumple el formato que valida la API.
- Resultado esperado: ofrecer un selector con las áreas aplicables, enviar el identificador seleccionado y permitir dejarlo vacío. Validar antes de pasar de página, según QA-27. Los logs no permiten verificar si ambos 400 tuvieron la misma causa.
- En la misma sesión de QA, GET /api/v1/beneficiarias/:id/hoja-evolutiva devolvió 403 a las 11:08:28 (SOL-d7cb8871-7814-47a0-8a14-98748b4c198c) y GET /api/v1/beneficiarias/:id/ficha-inicial/narrativas devolvió 404 a las 11:09:32 (SOL-d35aa53a-bfe1-46d2-844a-1cb53de5a750). Pendiente verificar el rol y el expediente de esas consultas. Los 403 anteriores de creación ya constan en QA-21 y QA-25.

## QA-29 — Trabajo Social recibe 403 al crear el borrador

- Rol observado: Trabajador Social, grupo 4. La Ficha social muestra «Nuevo borrador» y «No tienes permiso para realizar esta acción». En la captura está seleccionado el paso 4, «Plan de intervención».
- El 31/12/2026 a las 11:18:39, POST /api/v1/beneficiarias/:id/formularios-area devolvió 403 ACCESO_DENEGADO. Solicitud SOL-12059126-3a5b-43ca-8340-4d255b90c429.
- Queda pendiente verificar el permiso de gestión de fichas sociales y la asignación vigente al expediente. El mismo rechazo se observó en Medicina, Psicología y durante la prueba de Legal. Los 400 de datos inválidos de Trabajo Social ya están documentados en QA-28.

## QA-30 — Accesos a fichas visibles y consulta bloqueada para Coordinación

- Evidencia: en el expediente compartido, Coordinación de Medicina, grupo 4, ve accesos de su área y de otras, entre ellas Trabajo Social, Legal, Guardería y Psicología. La captura confirma la visibilidad de los botones.
- Resultado reportado: al intentar consultar las fichas específicas, el acceso se bloquea incluso en el área propia.
- Resultado esperado: mostrar los accesos según los permisos efectivos de cada rol de coordinación y su alcance en el expediente. Permitir consultar las fichas de su área cuando la matriz y el alcance del caso lo autoricen.
- Alcance: revisar todos los roles de coordinación. Comprobar por separado la visibilidad del acceso y la consulta efectiva, con casos autorizados y fuera de su alcance.

### Seguimiento de QA-30 — Coordinación de Psicología

- La captura de Coordinación de Psicología, grupo 4, muestra la variante psicologia_mujer y el botón «Crear borrador» disponible junto al aviso «No tienes permiso para realizar esta acción». La evidencia corresponde a creación. Queda pendiente verificar la consulta de fichas existentes y si la matriz autoriza crear en ese expediente.
- El 31/12/2026, POST /api/v1/beneficiarias/:id/formularios-area devolvió 403 ACCESO_DENEGADO a las 11:49:46 (SOL-f2f1dcce-516d-41df-a18a-1b2c1e0a4991) y 11:53:13 (SOL-d61ccbf9-d9a6-4f5c-9fb1-95cc67a1e953). La ruta compartida no identifica por sí sola el rol ni la variante de cada intento.
- Otros registros nuevos de la sesión de pruebas: 401 en POST /api/seguridad/login a las 11:46:00 (SOL-d9644017-ee4a-4721-8a30-7c2c3ecf587c), 404 en GET /api/v1/beneficiarias/:id/ficha-inicial/narrativas a las 11:46:47 (SOL-1d89091d-1019-449c-b152-ae6e6cecbcfc) y 404 en GET /api/v1/guarderia/beneficiarias/:id/hijos a las 11:49:37 (SOL-e5583237-4b2a-4853-a409-c579e84b94ec). Pendiente confirmar el contexto de cada solicitud.

### Seguimiento de QA-30 — Coordinación de Legal

- Con Coordinación de Legal, grupo 4, se abre el listado «Fichas del área» del expediente. La pantalla muestra cero registros y el botón «Nueva ficha» deshabilitado, aunque el mensaje invita a crear la primera ficha.
- La captura acredita que la interfaz bloquea el inicio del alta. No se aportó una solicitud de creación asociada a este intento.
- Pendiente verificar si la matriz autoriza a este rol a crear fichas de Legal, sus permisos efectivos y el alcance sobre el expediente. Si está autorizado, habilitar el alta. Si el rol solo puede consultar en ese caso, ajustar el mensaje del listado a las acciones disponibles.

### Seguimiento de QA-30 — Revisión general de permisos de coordinación

- El usuario reporta fallos en todos los roles de coordinación probados y plantea que podrían tener los mismos permisos. La equivalencia de permisos sigue pendiente de verificación.
- Comparar, por rol y área, los permisos previstos en la matriz con los permisos efectivos en QA. Verificar por separado la visibilidad del acceso, la consulta de fichas y la creación de borradores, tanto en expedientes autorizados como fuera de su alcance.
- Evidencia adicional: la captura de Coordinación de Medicina, grupo 4, vuelve a mostrar accesos a Trabajo Social, Legal, Guardería, Psicología y Psicología infantil, además de Medicina y Medicina infantil. El usuario reporta que las fichas específicas siguen bloqueadas, incluidas las del área propia. La captura acredita la visibilidad de los accesos. La consulta efectiva se debe verificar por rol, ficha y expediente.

### Seguimiento de QA-30 — Coordinación de Trabajo Social

- El usuario reporta que el problema se presenta en todos los roles de coordinación, sin excepciones en su revisión. Se registra como hallazgo transversal de QA.
- La captura de Coordinación de Trabajo Social, grupo 4, muestra el listado del área con cero registros y «Nueva ficha» deshabilitado, aunque el mensaje invita a crear la primera ficha. La evidencia confirma el bloqueo del alta desde esa pantalla.
- Verificar por cada coordinación qué accesos se muestran y si la consulta y la creación funcionan cuando la matriz y el alcance del expediente las autorizan.

## QA-31 — Las cuentas de Albergue aterrizan en Beneficiarias

- El usuario reporta que Coordinación y Trabajo de Albergue del grupo 4 quedan en la sección general de Admisión. Las capturas de Coordinación muestran el destino observado, /beneficiarias, y el módulo esperado, /albergue, con Concurrencia y estancias.
- En el código, la selección de ruta inicial busca primero entre los enlaces de Admisión. Ambos roles tienen permiso para consultar el perfil compartido, por lo que Beneficiarias puede tomar prioridad. Además, la ruta /albergue exige gestionar estancias. Coordinación tiene esa capacidad en la matriz del repositorio. Trabajo de Albergue tiene permiso para consultar estancias asignadas y registrar ingresos.
- Resultado esperado: al iniciar sesión, ambas cuentas deben llegar a un espacio de trabajo de Albergue que corresponda a sus permisos. Para Coordinación, verificar /albergue. Para Trabajo de Albergue, verificar el destino autorizado y el acceso a sus estancias asignadas sin ampliar el permiso de gestión.
- Pendiente comprobar por separado el destino tras iniciar sesión, la navegación del módulo y los datos accesibles para cada rol.

## QA-32 — Coordinación de Guardería queda sin acceso a su módulo

- La captura de Coordinación de Guardería, grupo 4, muestra la ruta /albergue con un aviso de acceso denegado y sin enlaces de trabajo. Durante la prueba no se encontró una entrada operativa a Guardería ni una ficha propia accesible para ese rol.
- Verificar la ruta de inicio y la navegación hacia Guardería. Comprobar el acceso al listado, la consulta y la creación de fichas propias según la matriz y el alcance del expediente. La captura evidencia el bloqueo en /albergue. Queda por verificar qué funciones de Guardería están disponibles en su ruta correspondiente.

## QA-33 — Falta un tablero de reportes para cada coordinación

- Requisito reportado: cada coordinación debe tener acceso a un tablero de reportes de su propia área.
- Definir por área los indicadores, filtros y acciones autorizadas. Verificar la visibilidad del acceso, la consulta de datos de su área y la separación respecto a otras áreas y a los reportes institucionales.

## Seguimiento de correcciones locales

- Ficha Inicial: se fijó Guatemala como emisor del DPI/CUI en el selector, se ajustó la obligatoriedad de las subdivisiones de residencia para países extranjeros y se validaron el rango de edad, el formato del ingreso mensual y el DPI/CUI de hijas e hijos. Se ajustaron la presentación de las casillas, el indicador de medios de agresión y el texto que identifica a quien entrevistó.
- Catálogos: se alinearon «Violación sexual» y el valor de catálogo «Otra relación». La migración 066 agrega los otros tres tipos de violencia detectados por la auditoría. Se verificó una instalación limpia y la reaplicación sin duplicados en PostgreSQL local.
- Legal y Trabajo Social: se precargó la fecha de atención en Legal y se marcaron campos de confirmación. Trabajo Social valida los campos obligatorios antes de avanzar y ofrece un catálogo para Coordinación con otras áreas.
- Albergue: la entrada de la sesión prioriza las secciones propias para cuentas con permiso de Albergue. Coordinación abre Concurrencia y el trabajador puede aterrizar en Ingresos según sus permisos. Queda pendiente verificar ambos perfiles en QA.
- Los cambios están en la rama local. Siguen abiertos otros hallazgos del informe, incluidos los 403 de operación, la ruta de Guardería, el tablero de cada coordinación y el flujo de fecha de nacimiento desconocida. Los permisos de creación de coordinación, los indicadores por área y la referencia a WUG requieren confirmación.

### Integración de main y decisiones confirmadas

- Se integró main en 0d1b997. Sus migraciones 064 y 065 se conservaron y la migración de tipos de violencia pasó a 066. Se conservaron la navegación de Albergue y la recuperación de sesión de main.
- Dirección solo consulta reportes agregados. Los listados nominales Anual y MINGOB y sus rutas de consulta, exportación e impresión se bloquean para ese rol.
- Las coordinaciones pueden crear fichas de su propia área en expedientes con asignación vigente. Los editores y listados de Legal y Trabajo Social ya reconocen el permiso de gestión por área que contempla la matriz. El servidor sigue comprobando autorización y asignación.
- El tablero de reportes por coordinación queda pendiente por decisión del usuario.
