# Informe de QA — Sistema Nuevos Horizontes

**Período de pruebas:** 16 al 19 de diciembre de 2026
**Entorno:** QA, cuentas del grupo 4

Las pruebas cubrieron la Ficha Inicial, el expediente compartido, Medicina y la navegación por rol. Los bloqueos principales fueron la confirmación de la Ficha Inicial, los errores de sesión durante la captura, el catálogo de variantes de Medicina y las diferencias entre las opciones visibles y los permisos efectivos. En Referencias y apoyo se logró avanzar con Área Médica en una ficha ficticia. Sigue pendiente verificar el guardado con Psicología y las demás opciones.

Los identificadores de solicitud permiten correlacionar los hallazgos con los registros del servidor. Los diagnósticos pendientes requieren verificación en QA.

## QA 2026-12-19 — Accesos de otras áreas visibles en el expediente compartido

- Rol: Médico, grupo 4. Abrir el perfil compartido de un expediente desde Beneficiarias.
- Resultado observado: el perfil muestra accesos a Trabajo Social, Legal, Referencias, Guardería y Psicología junto con Documentos, Evolución y narrativas. El usuario reporta que algunas opciones se pueden abrir pero no permiten operar.
- Resultado esperado: mostrar solo las opciones que correspondan a los permisos efectivos y al alcance de la cuenta en ese expediente. Verificar individualmente Documentos, Evolución y narrativas según capacidad, área, referencia y asignación. La API debe mantener sus controles para acceso directo.
- Estado: registrado. Pendiente cotejar cada enlace con la matriz y comprobar su comportamiento. La captura confirma la visibilidad de los botones, sin acreditar acceso a datos de otras áreas.

## QA 2026-12-19 — Creación de fichas médicas bloqueada

- Rol: Médico, grupo 4. En un expediente, abrir Medicina → Nueva ficha del área.
- Resultado observado: `GET /api/v1/tipos-formulario` devuelve `403 ACCESO_DENEGADO`. No cargan las variantes, «Crear borrador» aparece deshabilitado y la pantalla advierte que el catálogo de estados no está listo. Solicitud `SOL-da8611c7-31b0-4e90-bdb7-ef95dc88c794`.
- Resultado esperado: para una cuenta con autorización de captura en el expediente, cargar las variantes médicas aplicables y permitir crear el borrador. Si el catálogo devuelve 403, mostrar ese motivo en la interfaz.
- Diagnóstico inicial: el método `tipos()` carece de una declaración de acceso explícita. Revisar la política del catálogo y el permiso efectivo de captura en el expediente. La advertencia visual por sí sola no demuestra que falten estados configurados.
- Estado: registrado, pendiente de corrección y verificación.

## QA 2026-12-19 — Conflicto al crear el borrador de Ficha Inicial

- Reproducción observada: en «Nueva ficha inicial», seleccionar DPI/CUI emitido en Guatemala, nacionalidad Gabón y origen Guatemala → Santa Rosa → Santa María Ixhuatán. Completar los campos requeridos y pulsar «Crear borrador y continuar».
- Resultado observado: `POST /api/v1/fichas-iniciales` devuelve `409 RELACION_INCOMPATIBLE`. La interfaz muestra un aviso general sin señalar el campo. Solicitud `SOL-654ce4cc-e49f-4129-8163-27ecd7be94fa`.
- Segundo intento a las 16:39:47: el mismo 409 se reprodujo con Guatemala como país emisor, de nacionalidad y de origen, Petén como departamento, El Chal como municipio y otro CUI de prueba. Solicitud `SOL-57e1df27-add4-4954-b01a-0799e83ebeaa`. La diferencia entre nacionalidad y origen no es necesaria para reproducir el fallo.
- Seguimiento a las 16:47: el usuario reportó repetir el flujo de creación con los mismos pasos. Con Psicología, grupo 4, se creó el borrador #6 (versión 1) y se abrió Identificación. Los intentos previos en Medicina devolvieron 409. Queda pendiente repetir la comparación con el mismo rol para aclarar la diferencia.
- Durante este intento se registró un 404 REGISTRO_NO_ENCONTRADO en GET /api/v1/catalogos/:tipo, solicitud SOL-159e0bcc-37b6-4ca4-be62-13224c834b91. La ruta del log no identifica el catálogo concreto. El borrador se creó y queda pendiente verificar si algún selector quedó afectado.
- Resultado esperado: guardar el borrador si las referencias y los datos son válidos. Si hay una incompatibilidad, identificar el campo o la combinación que se debe revisar.
- Diagnóstico: el repositorio de Beneficiarias traduce tanto una clave foránea inválida (`23503`) como una restricción CHECK incumplida (`23514`) al mismo conflicto. La evidencia no confirma que la nacionalidad y el origen distintos sean la causa.
- Estado: registrado. Pendiente identificar la restricción original de PostgreSQL en una reproducción con datos ficticios.

## QA — Fecha de atención sin valor inicial

- Pantalla: Nueva ficha inicial, paso Identificación.
- Resultado observado: «Fecha de atención» aparece vacía y el formulario solicita seleccionarla.
- Resultado esperado: al iniciar una ficha nueva, el campo debe mostrar la fecha del día en horario de Guatemala y permitir cambiarla antes de guardar. Al reabrir el borrador debe conservarse la fecha guardada.
- Estado: registrado, pendiente de corrección y verificación.

## QA 2026-12-19 — Menú vacío para Digitalizador de Ficha Inicial

- Reproducción: iniciar sesión con Digitalizador de Ficha Inicial, grupo 4, y abrir el inicio.
- Resultado observado: la sesión se muestra en el encabezado, el menú lateral está vacío y el inicio indica «Selecciona una sección disponible en el menú».
- Resultado esperado: el rol debe tener una entrada a sus flujos autorizados cuando su asignación esté vigente, incluida la consulta de capturas propias.
- La matriz contempla migrar Ficha Inicial, consultar capturas propias, editar y confirmar registros migrados, y solicitar correcciones. El inicio actual solo contempla perfil compartido, reportes y creación ordinaria de Ficha Inicial.
- Estado: registrado. Pendiente comprobar capacidades efectivas en QA y si existen pantallas y rutas para los flujos de Digitalización.

## QA 2026-12-19 — Fichas confirmadas devuelve 401 a Secretaría

- Rol observado: Secretaría, grupo 4. Desde el menú lateral, abrir «Fichas confirmadas».
- Resultado observado: la opción aparece en el menú y el encabezado muestra la cuenta. La página pide iniciar sesión y `GET /api/v1/fichas-iniciales` devuelve `401 AUTENTICACION_REQUERIDA`. Solicitud `SOL-23924cb3-3a50-457f-b6f2-73d9fcc33111`.
- Resultado esperado: con sesión válida y los permisos correspondientes, mostrar las fichas confirmadas. Si la sesión caduca, la interfaz debe reflejar ese estado e indicar cómo iniciar sesión nuevamente.
- Estado: registrado. Pendiente reproducir tras un inicio de sesión nuevo y comprobar si la solicitud lleva la sesión vigente. El 401 observado por sí solo no establece que falte un permiso al rol.

## QA — País de origen, departamento y municipio en Ficha Inicial

- Reproducción: abrir «Nueva ficha inicial», seleccionar Guatemala en «País de origen» e intentar elegir departamento y municipio.
- Resultado observado: no se pudo seleccionar departamento ni municipio. La captura muestra el departamento sin selección y el municipio deshabilitado. Ambos campos aparecen como obligatorios.
- Resultado esperado: distinguir «País de nacionalidad» de «País de origen». Para Guatemala, cargar los departamentos activos y, al elegir un departamento, sus municipios. Comprobar que se pueda continuar al completar ambos campos.
- Origen extranjero: queda por definir si la división territorial y la localidad se capturan en texto libre o se eligen de un catálogo. La captura no permite determinar el comportamiento para otros países.
- Contraprueba del 2026-12-19: con la cuenta de Medicina del grupo 4, en la misma pantalla de Nueva ficha inicial, sí cargaron los departamentos y municipios de Guatemala. Se pudo elegir Santa Rosa y Santa María Ixhuatán. El fallo puede depender de la sesión o de las condiciones de la prueba.
- Evidencia de los logs: entre las 16:30:31 y las 16:30:38, `GET /api/v1/catalogos/departamentos` devolvió `401 AUTENTICACION_REQUERIDA` varias veces (por ejemplo, `SOL-9ca468d8-f51e-4d99-840d-d7e707f4575d`). También se observaron 401 en países y fichas iniciales, y 404 en `/api/v1/catalogos/:tipo` más tarde. Los logs no identifican el rol ni el catálogo concreto de los 404.
- Estado: registrado con éxito en una segunda prueba. Pendiente repetir con sesión recién iniciada en Secretaría y Medicina, y comparar las respuestas de departamentos y municipios para el mismo país.

## QA — Tipo de acompañante en Ficha Inicial

- Reproducción: abrir el selector «Tipo de acompañante» en Ficha Inicial.
- Resultado observado: el selector solo muestra «Sin acompañante o pendiente».
- Resultado esperado: el selector debe ofrecer los tipos activos del catálogo para registrar a una persona acompañante.
- Estado: registrado, pendiente de verificar la carga del catálogo y su visualización en QA.

## QA — País emisor de DPI/CUI en Ficha Inicial

- Rol: Secretaría, grupo 4. Pantalla: Nueva ficha inicial, paso 1 (Identificación).
- Reproducción: seleccionar DPI/CUI en Tipo de documento y abrir País de emisión del DPI/CUI.
- Resultado observado: el selector ofrece el catálogo completo de países, incluidos países distintos de Guatemala. La captura y el código del formulario muestran las opciones, pero falta comprobar si el backend acepta guardarlas.
- Resultado esperado: con DPI/CUI, el país emisor debe quedar limitado a Guatemala. Con Pasaporte debe poder seleccionarse el país emisor correspondiente. País de nacionalidad y País de origen conservan sus selecciones independientes.
- Estado: registrado, pendiente de corrección y verificación.

## QA 2026-12-16 — Menú de Administración general

La cuenta de QA de Administración general del grupo 4 recibió 13 respuestas 403 al navegar desde opciones visibles. Fueron cinco en Beneficiarias, tres en países, tres en catálogos por tipo y dos en fichas iniciales. La matriz exige `consultar:perfil_compartido` o `crear:ficha_inicial` para esas rutas. El rol principal de Administración general carece de ambas capacidades. El frontend filtraba solo Reportes y enviaba el inicio de sesión a Beneficiarias. Se alinearon menú, rutas directas y entrada por defecto con las capacidades efectivas de la sesión. Revalidar con la cuenta de QA en navegador.

## QA 2026-12-19 — Medicina no puede registrar hijas o hijos

- Rol observado: Médico, grupo 4. En el expediente compartido, abrir «Registrar hija o hijo», completar el formulario y guardar.
- Resultado observado: la opción y el formulario están disponibles, pero `POST /api/v1/beneficiarias/:id/hijos` devuelve `403 ACCESO_DENEGADO`. La interfaz muestra «No tienes permiso para realizar esta acción». Solicitud `SOL-9dd1d92e-e988-4063-9049-a345569ad457`.
- Resultado esperado según la regla indicada durante QA: todas las áreas deben poder registrar hijas e hijos en los expedientes donde estén autorizadas a hacerlo. Alinear la visibilidad de la opción con la autorización de guardado.
- Estado: registrado. El 403 se observó en Medicina. Pendiente revisar la capacidad efectiva de registro y el alcance por expediente, y verificar el flujo en las demás áreas.

## QA 2026-12-19 — El buscador de coincidencias permite introducir más de 13 dígitos

- Pantalla: Nueva ficha inicial → Buscar coincidencias existentes → Nombre o DPI/CUI.
- Resultado observado: el campo admite más de 13 dígitos. La interfaz muestra «El DPI/CUI debe contener exactamente 13 dígitos» y deshabilita «Buscar».
- Resultado esperado: limitar a 13 dígitos las entradas exclusivamente numéricas, tanto al escribir como al pegar. Mantener la validación de exactamente 13 dígitos para buscar por DPI/CUI y permitir nombres de más de 13 caracteres.
- Estado: registrado, pendiente de corrección y verificación.

## QA 2026-12-19 — Falta el botón para continuar la Ficha Inicial en borrador

- Pantalla: expediente compartido → tarjeta «Ficha inicial».
- Resultado observado: al abrir el expediente con un borrador según la prueba de QA, la tarjeta indica que no hay una ficha inicial disponible y no ofrece una acción para retomarlo.
- Resultado esperado: si la ficha está en borrador, mostrar su estado y el botón «Continuar borrador» a la persona que lo creó mientras conserve el permiso vigente de captura. El botón debe abrir el borrador existente con los datos guardados.
- Estado: registrado, pendiente de corrección y verificación con la cuenta creadora y otra cuenta sin autorización de edición.

## QA 2026-12-19 — Residencia en el extranjero bloquea el avance de la Ficha Inicial

- Pantalla: Ficha Inicial → paso 2, «Residencia y contacto». Ejemplo observado: Andorra como país de residencia.
- Resultado observado: departamento y municipio siguen siendo obligatorios, pero no hay opciones seleccionables. El usuario reporta que no puede continuar.
- Resultado esperado: cuando el país carezca de catálogo, permitir escribir y guardar la división administrativa y la localidad correspondientes, y avanzar. Para Guatemala se mantienen los selectores de departamento y municipio.
- Estado: registrado, pendiente de corrección y verificación del guardado y la reapertura con una residencia extranjera.

## QA 2026-12-19 — Errores de catálogo y validación al guardar la Ficha Inicial

- 16:55:15 — GET /api/v1/catalogos/:tipo devolvió 404 REGISTRO_NO_ENCONTRADO. Solicitud SOL-bb72a049-69b7-44ef-8f61-bd756800b7c2.
- 17:06:51, 17:08:04 y 17:08:26 — PATCH /api/v1/fichas-iniciales/:id/paginas/:pagina devolvió 400 DATOS_INVALIDOS. Solicitudes SOL-21de054c-b560-48fd-9a9e-29f4312cc0e9, SOL-03dd810a-b69c-4ea0-b85d-8211f4a08bc7 y SOL-3410799f-e3f7-475d-98fe-8ed6e79666b1, respectivamente.
- Mensaje observado según el reporte de QA: la interfaz mencionó «errores demográficos».
- Pendiente identificar el catálogo, la página y los campos afectados. Las rutas parametrizadas del log no permiten establecer si el 404 provocó los 400. La entrada de las 17:22:20 está truncada.

## QA 2026-12-19 — El DPI/CUI de hijas e hijos admite más de 13 dígitos

- Pantalla: Ficha Inicial → paso 4, «Familia» → «Hijas e hijos».
- Resultado observado: el campo DPI/CUI admite más de 13 dígitos.
- Resultado esperado: aceptar solo dígitos y limitar la entrada a 13 al escribir o pegar. El campo puede quedar vacío. Si se completa, debe contener exactamente 13 dígitos para guardar.
- Estado: registrado, pendiente de corrección y verificación.

## QA 2026-12-19 — Quitar «Otro» del selector Sexo de hijas e hijos

- Pantalla: Ficha Inicial → paso 4, «Familia» → «Hijas e hijos».
- Resultado observado: aparece una casilla «Otro» junto al selector obligatorio «Sexo».
- Resultado esperado: retirar la casilla «Otro» y su campo de texto de este formulario. Conservar las opciones del selector.
- Estado: registrado, pendiente de corrección y verificación.

## QA 2026-12-19 — Selección múltiple en tipos de violencia y medios de agresión

- Pantalla: Ficha Inicial → paso «Violencia».
- Resultado observado: «Tipo de violencia» y «Objeto o medio de agresión» permiten elegir una sola opción del catálogo por campo.
- Resultado esperado: permitir varias selecciones en ambos campos y conservarlas al guardar y reabrir la ficha. La opción manual «Otra» debe poder coexistir con las selecciones del catálogo.
- Alcance de revisión: revisar los demás selectores de la ficha y habilitar selección múltiple donde varias respuestas puedan aplicar al mismo registro según las reglas de cada campo.
- Estado: registrado, pendiente de corrección y verificación.

## QA 2026-12-19 — Selección múltiple en situaciones de riesgo

- Pantalla: Ficha Inicial → paso 6, «Situación y análisis de riesgo».
- Resultado esperado: permitir seleccionar varios factores declarados y varias opciones en «¿Quién la ha estado agrediendo?», con captura manual mediante «Otra situación» u «Otros» junto a las opciones del catálogo. Conservar las selecciones al guardar y reabrir.
- Pendiente confirmar si «Tiempo de agresión» admite varios períodos en un mismo registro. «¿Agrede a otros familiares?» conserva una respuesta única de sí o no.
- Estado: registrado, pendiente de corrección y verificación.

## QA 2026-12-19 — Selección múltiple en referencias internas

- Pantalla: Ficha Inicial → paso 7, «Referencias y apoyo» → «Origen y derivaciones».
- Resultado observado: «Referencia interna» permite elegir un solo destino.
- Resultado esperado: permitir seleccionar varios destinos internos en una misma ficha, guardar todas las selecciones y mostrarlas al reabrirla.
- Estado: registrado, pendiente de corrección y verificación.

## QA 2026-12-19 — Error de catálogo y selección múltiple en referencia externa

- Evidencia: en «Referencias y apoyo» aparece «La referencia no existe en el catálogo» con CAIMUS visible en «Referencia externa». Solicitud SOL-38b865f6-0ac7-410d-ba26-bd32af1040ec.
- Verificación en código: ambos selectores de referencia son de selección única y el backend rechaza más de una selección por tipo. El mensaje aparece si el nombre enviado no se encuentra en el catálogo interno o externo correspondiente. CAIMUS figura en el catálogo externo de la migración 036. Falta comprobar cuál de las dos referencias falló y qué valores están instalados en QA.
- Resultado esperado: permitir varias referencias externas y guardarlas junto con la opción «Otra» de texto manual cuando haga falta. «Ninguna» debe ser excluyente. Revisar también la opción «Otro» con texto manual en «Institución o medio que refirió».
- Estado: verificado en código y documentado. Pendiente comprobar los catálogos de QA y corregir el flujo.

### Seguimiento del error de referencias

- Los guardados de las 17:30:33, 17:31:41 y 17:31:49 devolvieron 400 DATOS_INVALIDOS. Solicitudes SOL-38b865f6-0ac7-410d-ba26-bd32af1040ec, SOL-942d5d0c-336b-404e-b533-039daee5f048 y SOL-aa7b3913-dd98-4e99-8de8-0ea855a44da5.
- La captura de la última solicitud muestra «La referencia no existe en el catálogo», con Psicología como referencia interna y Consulado de México como externa. El aviso se reprodujo con una referencia externa distinta de CAIMUS. Queda por identificar el campo rechazado. La pantalla marca «Referencias» como «Guardada» pese al error del último guardado.

## QA 2026-12-19 — Error de autenticación al guardar y cerrar sesión

- 17:22:32 — PATCH /api/v1/fichas-iniciales/:id/paginas/:pagina devolvió 401 AUTENTICACION_REQUERIDA. Solicitud SOL-1f008938-a74c-47e7-aa7d-6014c527e0cf. El fragmento anterior muestra otro 401 de guardado con identificador incompleto.
- 17:22:38 — POST /api/seguridad/logout devolvió el mismo 401. Solicitud SOL-cf2a98c8-d300-4e8c-a014-9b01f4767824.
- Pendiente verificar por qué la sesión dejó de ser válida y cómo responde la aplicación al guardar un borrador o cerrar sesión en ese estado.

### Seguimiento — Diferencia entre la etiqueta de Psicología y el catálogo interno

- 17:32:59 — Otro PATCH devolvió 400 DATOS_INVALIDOS, solicitud SOL-4a1a13f6-6946-4cea-b99b-5b3db247bcbf. La captura muestra Juzgado de la Niñez, Psicología y Patronato del Diabético. QA reporta que cambiar las opciones no resolvió el bloqueo.
- La interfaz envía «Psicología» como valor de referencia interna, pero la migración 036 registra «Área Psicológica». El guardado busca primero la referencia interna por nombre exacto. Si QA conserva ese catálogo, la discrepancia explica por qué cambiar la referencia externa no resuelve el error. «Patronato del Diabético» sí figura en el catálogo externo de esa migración.
- Pendiente confirmar los valores instalados en QA y alinear el valor enviado con el catálogo.

- Alternativa temporal para QA con datos ficticios: dejar «Referencia interna» sin seleccionar si el formulario permite limpiarla. El repositorio admite una lista vacía. Si el selector no permite limpiar el valor, probar «Área Médica», cuyo nombre coincide en la interfaz y en la migración 036. Mantener un origen válido y probar primero con «Referencia externa» sin seleccionar, evitando «Ninguna» porque se muestra en la interfaz pero no figura como entrada del catálogo externo de esa migración.
- Verificación pendiente en la aplicación: pulsar «Siguiente» y comprobar que se abre «Cierre». Usar una derivación distinta únicamente en una ficha ficticia.

- Seguimiento confirmado por QA: en el borrador #6, versión 13, se guardó «Referencias y apoyo» y el usuario reportó que pudo continuar. En la captura se ve «Juzgado de Familia» como origen, «Área Médica» como referencia interna y «No» en «¿Recibió apoyo?». «¿Trae denuncia?» y «Referencia externa» quedaron sin seleccionar.
- Esta combinación permitió avanzar en la ficha ficticia. Sigue pendiente corregir y verificar la referencia interna «Psicología» contra el catálogo de QA. La prueba cambió más de un campo, por lo que no aísla por sí sola el valor que causó el 400.

## QA 2026-12-19 — Selección múltiple para acciones del primer contacto

- Pantalla: Ficha Inicial → «Acciones realizadas en el primer contacto».
- Resultado observado: el desplegable permite elegir una sola acción del catálogo.
- Resultado esperado: permitir seleccionar varias acciones del mismo primer contacto, además de registrar «Otra» con texto libre cuando corresponda. Verificar que todas las acciones se conserven al guardar y reabrir y se reflejen según la regla de conteo del bloque 17.
- Revisión general pendiente: inventariar los selectores de la Ficha Inicial y definir para cada campo si admite una sola opción o varias, qué opciones son excluyentes y cuándo corresponde «Otro» con texto libre. Aplicar la definición en la interfaz, la validación y el guardado.
- Estado: registrado, pendiente de definición por campo, corrección y verificación.

## QA 2026-12-19 — La confirmación de Ficha Inicial devuelve 409

- A las 17:38:02 y 17:39:57, POST /api/v1/fichas-iniciales/:id/confirmar devolvió 409 ESTADO_NO_PERMITIDO. Solicitudes SOL-abe9c12a-6585-4a9e-ae45-9e331d7b6420 y SOL-5efee074-56b9-4d47-a0ce-1a70c469e075.
- Resultado observado: «El estado actual del registro no permite realizar esta acción».
- Verificación en código: el mismo mensaje público cubre tanto una ficha que ya no está en BORRADOR como un error PostgreSQL 23514 durante la transacción de confirmación. El log por sí solo no identifica la condición exacta.
- Seguimiento: comprobar el estado persistido y, si sigue en BORRADOR, identificar la restricción que rechaza la confirmación. El PATCH de las 17:34:12 devolvió 400 DATOS_INVALIDOS (SOL-b44bfd95-5d7e-4cf7-b395-3179a9edcb0f). Su relación con el 409 queda por comprobar.

## QA 2026-12-19 — La sesión se cierra antes de lo esperado durante la captura

- El usuario reporta que la sesión se cierra muy rápido mientras trabaja en la Ficha Inicial. A las 17:49:55, GET /api/v1/fichas-iniciales/:id devolvió 401 AUTENTICACION_REQUERIDA (SOL-20d20bb4-c2f2-4c04-b182-1c413a4cfa3a). A las 17:50:02, POST /api/seguridad/logout devolvió el mismo 401 (SOL-f242a208-5f64-43b5-9efb-1a11c5d8d1d4). Se suma a los 401 del guardado y cierre de sesión de las 17:22.
- Pendiente medir el tiempo desde el inicio de sesión y desde la última actividad, revisar si la renovación funciona en QA y verificar cómo se recupera el borrador tras volver a iniciar sesión. El log acredita los 401, pero no identifica la causa ni la duración de la sesión.
- En la misma secuencia, el listado de fichas iniciales devolvió 403 ACCESO_DENEGADO a las 17:50:42 y 17:50:44 (SOL-e108da47-bc5d-4e00-95b6-43c5b0d2006b y SOL-035b55b0-f0ef-442a-bfd9-4a5d9df5d6b1). La confirmación volvió a devolver 409 ESTADO_NO_PERMITIDO a las 17:51:06 (SOL-7560c3fc-26ee-4562-ac32-1696c86ff494). No se ha comprobado una causa común con los 401.

## QA 2026-12-19 — Campos obligatorios sin asterisco en la Ficha Inicial

- Resultado reportado: varios campos que la ficha exige completar no muestran el asterisco de obligatoriedad.
- Resultado esperado: revisar los ocho pasos y marcar con asterisco cada campo obligatorio según las reglas aplicables. En los campos condicionales, mostrarlo cuando se cumpla la condición que los hace obligatorios.
- Verificar que la indicación coincida con la validación al avanzar y al confirmar. Si una regla exige al menos una respuesta en una sección, señalar el requisito en la sección.
- Estado: registrado, pendiente de inventario por campo, corrección y verificación.

## QA 2026-12-19 — Coordinación de Medicina no puede consultar hijas e hijos

- Rol observado: Coordinación de Medicina, grupo 4. Al abrir el expediente compartido, la sección «Hijas e hijos vinculados» muestra «No tienes permiso para realizar esta acción». El botón «Registrar hija o hijo» permanece visible.
- A las 17:54:10, GET /api/v1/beneficiarias/:id/hijos devolvió 403 ACCESO_DENEGADO. Solicitud SOL-ea32bfab-cbcf-4956-aaef-10895057e496.
- Verificar el permiso de consulta y el alcance del expediente para este rol. Evaluar por separado el permiso de registro y mostrar el botón según la autorización efectiva. El 403 corresponde a la consulta. La captura no comprueba el resultado del guardado con este rol.
