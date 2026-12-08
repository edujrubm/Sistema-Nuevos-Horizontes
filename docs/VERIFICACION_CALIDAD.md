# Verificación y calidad

## Frente C — verificación de contexto en el listado de Guardería

El cliente valida el tipo, el niño inscrito seleccionado y el expediente de todas las fichas que recibe. Se comprobó una respuesta válida y el rechazo de respuestas de otro niño, otro expediente y otra área. Pasaron 59 pruebas de Guardería y el chequeo de tipos. Una prueba con servidor quedó omitida. Los rechazos de la API por rol o expediente siguen pendientes de D-17 y D-23.

## Frente C — permisos de Ficha Inicial para Guardería

En refactor de pruebas, con una consulta de solo lectura, sólo coordinación tenía habilitados `crear:ficha_inicial` y `confirmar:ficha_inicial`. Ninguno de los tres roles tenía `consultar:ficha_inicial` explícito. Coordinación y personal operativo tenían consulta del perfil compartido. D-23 confirma creación y consulta de todos los campos para los tres roles. La brecha queda registrada para A/B.

## Frente C — alta incierta en Medicina

Las pantallas de beneficiarias y niñez requieren consultar el listado tras perder la respuesta de un alta. La regresión de niñez comprobó que un fallo de consulta y el cierre del panel mantienen bloqueada una segunda creación. La consulta exitosa reabrió el acceso al listado sin repetir la escritura. Pasaron 14 pruebas dirigidas y el chequeo de tipos web con API simulada.

## Frente C — guardado incierto en Medicina

Los editores de beneficiarias y niñez mantienen la captura y bloquean el reenvío si falta la confirmación de guardado o la API informa un resultado incierto. La regresión en el editor de beneficiarias simuló ambos códigos y una recarga fallida antes de recuperar la versión vigente. Se comprobó que salió una sola escritura. Pasaron 13 pruebas dirigidas y el chequeo de tipos. La prueba de interfaz usó una API simulada.

## Frente C — listados de Medicina compatibles con Neon

- Regresión reproducible en `test/medicina-neon.integration.cjs`. En Neon aislado verificó paginación por cursor a través del servicio, separación de la ficha infantil, edad histórica, detalle clínico y capturista para las tres variantes, y ausencia de cabeceras y detalles de prueba tras el rollback. Para repetirla, compilar la API y ejecutar `node --test test/medicina-neon.integration.cjs` con `NH_MEDICINA_TEST_URL_FILE` apuntando al archivo privado del laboratorio con SYN-FI-004 confirmado, un niño vinculado y la cuenta sintética de coordinación médica.
- Refactor de pruebas: las dos consultas de historial con cursor se ejecutaron en una transacción de solo lectura con un identificador vacío.

Tras retirar los dos bloques de D-19, aprobaron las dos consultas de historial en refactor de pruebas en solo lectura. En Neon aislado, mujer, adolescente y niñez devolvieron la identidad histórica y el detalle clínico sintéticos y se comprobó la reversión. La API compiló y pasaron cinco pruebas de Medicina. La validación se hizo en repositorio. La autorización efectiva de los endpoints sigue pendiente de D-17.

## Frente C — recarga e historiales de Medicina

- Los editores de Medicina de beneficiarias y niñez mantienen el bloqueo hasta recuperar la versión vigente. La regresión de beneficiarias verificó que una consulta fallida conserva el borrador y una posterior lectura correcta lo reemplaza sin repetir la escritura. Pasaron 11 pruebas dirigidas y el chequeo de tipos web.
- En refactor de pruebas, una transacción de solo lectura y un identificador sin registros confirmaron que las dos consultas mínimas de paciente se ejecutan. Los dos historiales fallaron con `42P01` por `new_horizons.datos_generales_atencion`. El reemplazo de ese bloque y el de familiares sigue pendiente de D-19.

## Frente C — recuperación de paternidad en Guardería

La interfaz conserva la captura si se pierde la respuesta de la escritura y exige consultar la paternidad del niño antes de desbloquear el formulario. La prueba simuló un primer fallo de consulta y luego la aparición del registro ya guardado. Se comprobó que la escritura salió una sola vez. Pasaron 55 pruebas de Guardería y el chequeo de tipos. Una prueba con servidor quedó omitida. El alta real sigue pendiente de D-22.

## Frente C — recuperación de responsables de Guardería

El panel conserva la captura ante un conflicto o una respuesta perdida. Para reanudar el guardado consulta los responsables y recarga la ficha completa antes de levantar el bloqueo. La prueba simuló una consulta fallida seguida de la lectura del responsable ya guardado y comprobó que la escritura se envió una sola vez. Pasaron 54 pruebas y el chequeo de tipos. Una prueba con servidor quedó omitida.

## Frente C — prueba reproducible de responsables de Guardería

Aprobó `test/guarderia-responsables-neon.integration.cjs` con Neon aislado. Comprueba alta, edición, incremento de versión, rechazo de versión anterior, auditoría con motivo, expediente sintético ajeno y ámbito local ajeno. La reversión confirmó ausencia de ficha, responsable y auditoría de la prueba. Para reproducirla, compilar la API y ejecutar `node --test test/guarderia-responsables-neon.integration.cjs` con `NH_GUARDERIA_TEST_URL_FILE` apuntando al archivo privado de conexión del laboratorio. Requiere la cuenta de coordinación y los casos sintéticos SYN-FI-003 y SYN-FI-004, este último confirmado y vinculado a un niño. No acredita permisos de una sesión ni la integración React.

## Frente C — alta incierta de fichas de Psicología

Las variantes de mujeres y niñez bloquean otra creación cuando se pierde la respuesta del alta. La regresión de niñez comprobó el bloqueo tras un fallo al consultar el listado y al cerrar el panel. Una lectura exitosa volvió a mostrar el listado y no se reenvió el alta. Pasaron 16 pruebas dirigidas y el chequeo de tipos. La prueba usó una API simulada.

## Frente C — respuesta de guardado incierta en Psicología

Los editores de mujeres y niñez conservan la captura y bloquean nuevas escrituras si un guardado o una confirmación queda sin respuesta. La prueba dirigida del editor de mujeres simuló una respuesta perdida y una recarga fallida, seguida de la lectura exitosa de la ficha vigente sin otro guardado. Pasaron 15 pruebas de Psicología y el chequeo de tipos. Las pruebas usan una API simulada.

## Frente C — recarga de Psicología y control integrado

- Los editores de Psicología de mujeres y niñez mantienen el bloqueo de guardado hasta recuperar la versión vigente. La regresión de mujeres comprobó que el primer fallo de consulta conserva la captura y que la segunda lectura muestra la versión vigente sin repetir la escritura. Pasaron las 14 pruebas dirigidas y el chequeo de tipos.
- Control integrado antes de esta prueba nueva: inventario de 44 migraciones y cinco pruebas aprobadas, backend 112 aprobadas y ocho omitidas, frontend 284 aprobadas, tres omitidas y una falla conocida del resumen de riesgo de Social (D-17). La compilación se ejecutó por separado y aprobó para API y web.

## Frente C — estados del editor de Guardería

El editor exige los códigos exactos `BORRADOR` para escritura de ficha y `CONFIRMADO` para el enlace de PDF. Dos pruebas comprobaron que estados desconocidos con esos sufijos conservan la lectura de ficha sin ofrecer esas operaciones. Pasaron 53 pruebas de Guardería y el chequeo de tipos. Una prueba con servidor se omitió.

## Frente C — recuperación del borrador de Guardería

El botón de recuperación permanece operativo tras un conflicto de versión. La prueba simuló una lectura fallida que conservó el borrador y el bloqueo, y luego una lectura válida que mostró la ficha vigente sin otra escritura. El editor mantiene montadas las capturas auxiliares durante la consulta de una ficha ya abierta. Pasaron 51 pruebas de Guardería y el chequeo de tipos. Una prueba con servidor quedó omitida.

## Frente C — recuperación del borrador de Legal

Tras un conflicto, el botón de recarga permanece operativo fuera del formulario bloqueado. La prueba simuló una recarga fallida que conservó el texto y el bloqueo, seguida de una lectura exitosa de la versión vigente sin repetir el guardado. Pasaron 38 pruebas de Legal y el chequeo de tipos. Una prueba con servidor quedó omitida.

## Frente C — recuperación del borrador de Trabajo Social

La prueba de React verificó que al fallar la recarga después de un conflicto se conserva el texto local y el guardado sigue bloqueado. Una segunda recarga exitosa reemplazó el borrador con la versión vigente después de la confirmación de la usuaria. La suite de Social registró 23 aprobadas, una omitida y una falla conocida en el resumen de riesgo pendiente de D-17. Aprobó el chequeo de tipos.

## Frente C — estados del editor de Legal

El editor usa los códigos exactos `BORRADOR` y `CONFIRMADO` del catálogo verificado en refactor de pruebas. Las pruebas con códigos desconocidos que comparten esos sufijos comprobaron que el editor conserva la lectura y no ofrece acciones de escritura. Pasaron 38 pruebas de Legal, una se omitió por requerir servidor, y aprobó el chequeo de tipos. La prueba de permisos efectivos y persistencia en Neon sigue pendiente.

## Frente C — estado de ficha en las cargas dirigidas de Documentos

La consulta de solo lectura en refactor de pruebas confirmó los códigos `BORRADOR`, `CONFIRMADO` y `DESCARTADO`, y que la API usa `CONFIRMADO`. React exige ahora el código exacto. Las pruebas para Social y Guardería comprobaron que un valor de prueba con ese sufijo no habilita una carga dirigida. Pasaron 25 pruebas de Documentos y el chequeo de tipos. La persistencia de la carga sigue pendiente de D-21.

## Frente C — recuperación de una anulación sin respuesta

React bloquea nuevas escrituras documentales al perder la confirmación de una anulación. La comprobación consulta la versión exacta y actualiza el listado antes de levantar el bloqueo. La prueba simuló la pérdida de respuesta, un primer fallo de consulta y una segunda consulta que confirmó la anulación ya aplicada, sin repetir la escritura. Pasaron 23 pruebas de Documentos y el chequeo de tipos web. D-17 y D-21 siguen pendientes para verificar con Neon.

## Frente C — doble confirmación de anulación documental

Una prueba de React confirmó dos veces en el mismo ciclo y registró una sola solicitud de anulación al cliente simulado. Pasaron las 22 pruebas dirigidas de Documentos y el chequeo de tipos web. La comprobación del flujo de anulación con persistencia real permanece pendiente de D-17 y D-21.

## Frente C — permisos locales de archivos PDF

La API compiló y aprobó seis pruebas de Documentos. Se verificó con un PDF sintético que la carga conserva los bytes y crea el directorio y el archivo sin acceso para grupo u otros usuarios. La prueba usó almacenamiento temporal y un repositorio simulado. La medida se aplica al crear recursos nuevos. La conciliación del almacenamiento existente y la solución institucional siguen en el alcance de D-03.

## Frente C — corrección de referencias legales en React

La interfaz impide enviar una corrección de una referencia confirmada si elimina el destino o el motivo de la referencia, en concordancia con la validación existente del backend. La prueba de regresión ejercitó el botón y el envío del formulario con un destino compuesto por espacios. Pasaron 36 pruebas de Legal, una que requiere servidor quedó omitida y el chequeo de tipos web aprobó. Los permisos y la persistencia de las correcciones siguen sujetos a D-17.

## Frente C — listados reales de Legal en refactor de pruebas

- La base de refactor resolvió un área por cada tipo (`LEGAL` y `REFERENCIA_LEGAL`) y no tenía fichas de esos tipos para comprobar la edad histórica. En Neon aislado se probaron ambas variantes con borradores sintéticos: la vista `v_identidad_formulario` devolvió edad 25 para una atención inmediatamente anterior al cumpleaños en Guatemala y el área se resolvió por tipo. La reversión comprobó ausencia de los dos borradores.

Se ejecutó `LegalRepository.list` para `LEGAL` y `REFERENCIA_LEGAL` en `nuevos_horizontes_refactor_pruebas_20261207`, en una transacción de solo lectura. Las dos variantes devolvieron `42703` por `form.area_id`. El cotejo de metadatos confirmó que los mapeos de detalle `ficha_legal` y `referencia_legal` no tienen columnas ausentes. La adaptación pendiente está en la cabecera de formulario, incluida la proyección histórica que consume el editor.

## Frente C — contraste con Neon refactor de pruebas

- Base de referencia `nuevos_horizontes_refactor_pruebas_20261207`, esquema `new_horizons`. La sesión se confirmó en solo lectura. El catálogo repitió las incompatibilidades del laboratorio para `beneficiaria.cui`, la cabecera compartida de formularios, los contadores de Psicología y las referencias antiguas de Documentos, Evolución y Paternidad. Los vínculos normalizados de esos módulos están presentes.
- Se observaron el índice parcial de correo activo de 045, la tabla de permiso interno de 046 y su trigger de purga habilitado. No apareció una tabla de historial de migraciones en los esquemas visibles a la cuenta. Los objetos observados acreditan efectos de esquema; falta conciliar nombres y hashes aplicados según D-01.
- `pnpm run check:migrations` aprobó el inventario de 44 migraciones y las cinco pruebas. El verificador registró `NO_VERIFICADO` para la BD porque se ejecutó sin un registro de aplicación.
- En el laboratorio aislado, la prueba reversible previa de responsables de Guardería aprobó edición, conflicto por versión anterior, motivo de auditoría y reversión. Las consultas de esta ronda en refactor no escribieron datos.

## Frente C — escritura de paternidad en Guardería

En una transacción reversible de Neon aislado, el alta por el repositorio devolvió `42703` al escribir `padre_nino.nombre`. La lectura normalizada posterior mantuvo el mismo total. Pasaron ocho pruebas del componente React con API simulada, incluida una que envía un vínculo sin nombre. D-22 registra la diferencia entre D-11 y los requisitos de la identidad normalizada, así como el alcance de una corrección de datos compartidos.

## Frente C — responsables de Guardería con el esquema de Neon

La API compiló. En una transacción reversible de Neon aislado se preparó una ficha sintética de Guardería y se verificaron consulta vacía, captura, consulta posterior, versión y auditoría del responsable. El repositorio rechazó un expediente ajeno y un área distinta en el contexto local. La reversión dejó la ficha sintética ausente. La prueba no acredita los permisos efectivos de una cuenta autenticada.

## Frente C — listado de niñez de Guardería en Neon

- El repositorio devolvió los dos niños de un expediente sintético en dos páginas de una fila, con el mismo total y sin repetir identificadores. La transacción fue de solo lectura. El laboratorio no tiene fichas confirmadas de Guardería para completar la consulta de una inscripción real.
- Comparación de metadatos TypeORM con Neon: las columnas mapeadas de `nino`, `ficha_guarderia` y `guarderia_responsable` existen. La cabecera compartida aún mapea `formulario_area.area_id` e `identidad_al_atender`, retiradas por 042. El listado de niñez usa una selección explícita para comprobar la inscripción y evita esas columnas. El listado de fichas hidrata la cabecera completa y requiere alinear la proyección histórica y el área con los demás consumidores.

## Frente C — autenticación de fichas y referencias de Legal

La API compiló y arrancó con Neon aislado en solo lectura. Se comprobaron 12 rechazos HTTP 401 en seis operaciones propias de Legal, cada una sin sesión y con token inválido. La suite dirigida de interfaz aprobó 35 pruebas y omitió una prueba que requiere servidor. Quedan pendientes la persistencia de fichas y referencias sobre el esquema vigente, la autorización por expediente y las rutas del motor compartido.

## Frente C — autenticación de Guardería

La API compiló y arrancó con Neon aislado en solo lectura. Ocho operaciones de perfiles, fichas, paternidad y responsables devolvieron 16 rechazos HTTP 401 esperados al probarlas sin sesión y con token inválido. La comprobación cubre los controladores propios de Guardería. Siguen pendientes el acceso por expediente y rol, la persistencia de responsables y los accesos a través del motor común.

## Frente C — cambio de estancia en egresos y nacimientos

Las pruebas verificaron que al cambiar de estancia se limpia el motivo de egreso o la captura de nacimiento y se exige confirmar nuevamente. Pasaron las 18 pruebas dirigidas de Albergue y el chequeo de tipos. El registro de nacimiento se repitió en Chrome con HTTP 201 y vínculos a expediente y estancia comprobados en Neon aislado. Se cerró el caso sintético al finalizar.

## Frente C — cambio de estancia en el formulario de salida

- La prueba de React confirmó que al seleccionar otra estancia se limpian el destino y la persona asignada, y que el registro queda deshabilitado hasta volver a capturarlos. Pasaron 17 pruebas de Albergue y el chequeo de tipos. Se repitió en Chrome el recorrido autorizado de salida con cuenta interna y retorno, con dos HTTP 201 y dos revisiones comprobadas en Neon aislado. La estancia sintética se egresó al finalizar.

## Frente C — estado de búsqueda del ingreso de Albergue

- La prueba con una respuesta pendiente confirma que al repetir la búsqueda se retiran la selección, los resultados previos y la acción de ingreso. El campo vuelve a habilitarse cuando responde la consulta. Pasaron las 16 pruebas dirigidas de Albergue y el chequeo de tipos web. La prueba de React usa el cliente de Admisión simulado; el endpoint real aún depende del Frente A.

## Frente C — filtros y paginación del historial de Albergue

- Segunda ronda en Chrome: tras preparar y cerrar otra estancia sintética, Neon contabilizó 23 eventos. React mostró 20 en la primera página, tres en la segunda y restauró los mismos 20 al volver. Las solicitudes observadas devolvieron HTTP 200.
- `pnpm run typecheck:web` y `pnpm run build:web` finalizaron correctamente.

- Chrome con cuenta sintética, Nest y Neon aislado: React mostró los 17 eventos del laboratorio y mantuvo deshabilitada la página siguiente para un límite de 20. El filtro Nacimiento mostró únicamente el evento sintético esperado. Las solicitudes observadas devolvieron HTTP 200.
- Repositorio en Neon aislado y en una instantánea de solo lectura: al usar un límite de dos, las dos primeras páginas devolvieron filas sin identificadores repetidos y el mismo total de 17. La navegación entre dos páginas desde el navegador quedó sin verificar, pues el laboratorio no superaba el límite de 20 de React.

## Frente C — asignación interna de Albergue desde React

- Chrome, Nest y Neon aislado: coordinación registró una salida con una cuenta interna sintética y confirmó el retorno. Ambas escrituras devolvieron HTTP 201. PostgreSQL conservó el identificador de la cuenta interna, el nombre de persona externa nulo, los tiempos y las dos revisiones de auditoría. La estancia sintética se egresó al finalizar.
- Suite Jest de backend: 25 suites aprobadas y tres omitidas, 112 pruebas aprobadas y ocho omitidas. Las pruebas en el navegador se ejecutaron por separado.

## Frente C — nacimiento de Albergue desde React

En Chrome una cuenta sintética de coordinación seleccionó una estancia preparada, completó el formulario de nacimiento y confirmó el registro. Nest respondió HTTP 201 y React mostró el mensaje de éxito. En Neon aislado se verificó el vínculo del niño sintético con la estancia y con el expediente de la beneficiaria. Se cerró la estancia mediante el repositorio y se comprobó el egreso del acompañante. Los registros sintéticos permanecen en el laboratorio.

## Frente C — salida temporal y retorno de Albergue desde React

Chrome, Nest y Neon aislado. Con una cuenta sintética de coordinación y una estancia preparada por el repositorio, se registró una salida temporal con destino y persona externa identificada. React mostró la salida pendiente. Al confirmar el retorno, desapareció del listado de pendientes. Las dos escrituras devolvieron HTTP 201. Se verificó en PostgreSQL un movimiento con ambos tiempos y dos revisiones auditadas. La estancia sintética se egresó al finalizar la prueba.

## Frente C — egreso de Albergue desde React

Se preparó una estancia activa por el repositorio sobre una ficha sintética ya confirmada en Neon aislado. En Chrome, la cuenta de coordinación eligió la estancia, indicó el motivo, confirmó el egreso y vio el mensaje de éxito. Nest devolvió HTTP 201. Una consulta posterior comprobó la fecha de egreso y la revisión de auditoría con ese motivo. La estancia sintética terminó egresada en el laboratorio. Esta prueba cubre el egreso desde React a partir de una estancia preparada.

La regresión del egreso con respuesta perdida simula una consulta de estado fallida seguida de una respuesta que confirma el cierre de la misma estancia. Verifica que el formulario conserve el motivo mientras el resultado siga pendiente y que sólo se envíe una solicitud de egreso. Pasaron las 19 pruebas de React de Albergue en seis archivos y `pnpm run typecheck:web`. La pérdida de respuesta se simuló en la prueba de React.

## Frente C — ingreso de Albergue desde React

Con Chrome, Nest y Neon aislado, la cuenta sintética de coordinación inició sesión y abrió el formulario de ingreso. Al buscar por nombre, `POST /api/v1/beneficiarias/buscar-coincidencias` respondió HTTP 500. La misma consulta TypeORM, ejecutada en solo lectura, confirmó `42703` por `beneficiaria.cui`, incluso al buscar sólo por nombre. La interfaz no llegó a seleccionar la ficha ni a enviar una solicitud de ingreso.

## Frente C — autenticación de Hoja Evolutiva

- API compilada y arrancada con Neon aislado en solo lectura. Consulta, creación, corrección e historial de revisiones devolvieron ocho rechazos esperados con `401 AUTENTICACION_REQUERIDA` al probar cada ruta sin sesión y con token inválido.
- La API pública todavía usa `entrada_evolutiva.formulario_id`, retirado por 040. Quedan pendientes el contrato de filtros y captura, la identidad del actor y la autorización efectiva por expediente y área de D-17. Los rechazos HTTP verifican exclusivamente el requisito de sesión.

## Frente C — persistencia documental en Neon

En la base aislada y en solo lectura se ejecutaron tres consultas del repositorio actual. Contexto falló con `42703` por `f.area_id`, listado por `d.formulario_id` y versiones por `formulario_id`. El catálogo PostgreSQL confirma que `documento_area` requiere `expediente_id` y `area_id`, y que ya no contiene `formulario_id`. La adaptación del contrato público y de la pantalla se registra en D-21.

## Frente C — compatibilidad de Psicología

- Neon aislado, transacción de solo lectura: el listado del repositorio compartido falló en ambas variantes con `42703`, columna `formulario_area.area_id`. Coordinar la adaptación del repositorio compartido con los frentes consumidores antes de certificar las rutas.
- El registro de Psicología de niñez coincide con las columnas de su detalle. El registro de Psicología de mujeres y React aún aceptan los dos contadores que 041 retiró. La vista de la fotografía histórica distingue faltante de cero. La proyección de interfaz queda en D-20.
- Pruebas dirigidas de React y contrato clínico: 16 aprobadas en cinco archivos. Estas pruebas no ejecutan el listado compartido en Neon.

## Frente C — revalidación de Social y Documentos

- Descarga PDF: compilación de API aprobada y cinco pruebas de backend aprobadas. La prueba nueva verifica una sola lectura de metadatos, comprobación del formulario de esa misma lectura, entrega de bytes idénticos y rechazo de un archivo alterado del mismo tamaño. Usa un PDF sintético local y dependencias de persistencia controladas. La autorización efectiva por expediente sigue pendiente de D-17.

- Frontend completo en `67eb54a`: 272 pruebas aprobadas, una fallida y tres omitidas. La falla de Social sigue siendo la ausencia de «Pendiente de catálogo» en el listado. La expectativa sigue activa; su resolución depende del contrato de consulta y proyección de D-17.
- Documentos: `pnpm --dir frontend exec vitest run src/modules/documentos` aprobó 21 pruebas en dos archivos. `node --test test/documentos-arquitectura.unit.cjs` aprobó cuatro comprobaciones, incluidas la exclusión de claves privadas de la respuesta pública y la restricción de la consulta de inscripción cuando falta el identificador del niño.
- La suite histórica `test/zzz-documentos-unificados.integration.cjs` usa rutas sin sesión y una beneficiaria fija. Para usarla como evidencia de autorización en Neon aislado, se requiere una cuenta sintética autenticada y un expediente propio del laboratorio. Las pruebas anteriores no certifican descarga por expediente ni permisos efectivos de área.

## Frente C — transiciones de Albergue y consultas de área — 2026-12-08

- Neon aislado actualizado con 045/046. Se verificaron el índice parcial de correo activo y la tabla de permiso interno de descarte. No se aplicaron cambios al ambiente de referencia.
- Albergue: `test/albergue-neon.integration.cjs` sobre el laboratorio actualizado. Rechazó ingreso sin ficha confirmada, duplicado y egreso con salida pendiente; registró asignación externa e interna, retornos y egreso; comprobó dos registros de auditoría de la estancia y revirtió los datos sintéticos. También verificó rollback tras un ingreso con niño ajeno, rechazo de dos asignaciones simultáneas en el mismo cuerpo y rechazo de retorno posterior al egreso. Pasaron las 15 pruebas de frontend de Albergue. La prueba de duplicado es secuencial.
- Nacimientos de Albergue en Neon aislado. La prueba de integración aprobó el vínculo con expediente y estancia, el rechazo de fecha futura y duplicado, el cierre de la estancia del menor al egresar y la consulta del evento en el historial. Los datos de esta prueba se revirtieron.
- Concurrencia de Albergue en Neon aislado. En cada par de solicitudes simultáneas de ingreso, salida y retorno, dos conexiones independientes produjeron un éxito y un rechazo de negocio esperado. Se comprobaron dos revisiones de auditoría de movimientos y se egresó la estancia sintética. El caso se conservó en el laboratorio para contrastarlo desde React.
- Chrome con React, Nest y Neon aislado. La cuenta sintética de coordinación inició sesión y el historial mostró la estancia sintética egresada. Las tres respuestas observadas de login y Albergue fueron HTTP 200. La escritura desde la interfaz y las restricciones por estancia quedan sin verificar.
- Guardería: en Neon aislado se probó lectura de la identidad normalizada, dos páginas de resultados y rechazo del cruce de expediente. Rollback comprobado. No se cambiaron las escrituras.
- Social: el resumen de base ejecutó en Neon aislado, conservó el CUI enmascarado y el valor nulo de riesgo sin catálogo; se verificó el rollback del documento sintético. La prueba del resumen en la interfaz sigue fallando y conserva su expectativa.
- Medicina: dos suites y cinco pruebas unitarias aprobadas. Se comprobó la consulta mínima de paciente, pero el listado en Neon todavía falla con `42P01` en el bloque retirado de datos generales. El uso del bloque de familiares retirado también sigue pendiente de D-19.
- Arranque real en Neon aislado y solo lectura: Swagger respondió `200`, y nueve rutas de Albergue, Medicina y Social devolvieron los 18 rechazos esperados con `401` ante falta de sesión o token inválido. Las pruebas no confirman permisos por expediente o área.
- Control integrado de la ronda antes del último ajuste de Swagger: backend 112 pruebas aprobadas y ocho omitidas; frontend 272 aprobadas, una fallida en Social y tres omitidas. Compilación de API y frontend aprobada por separado. La prueba adicional de asignación interna forma parte de las 15 de Albergue comunicadas arriba.

## Frente C — línea base y primeras correcciones — 2026-12-08

- Línea base en `e5c465f`, anterior a los cambios. Inventario de 44 migraciones válido, cinco pruebas de inventario aprobadas, typecheck web aprobado y backend con 112 aprobadas y ocho omitidas. El frontend repitió las 23 fallas previas: 13 Legal, cinco Social y cinco Guardería, con 248 aprobadas y tres omitidas.
- Neon de referencia en solo lectura: se observó el índice de correo activo de 045 y, de 046, la tabla de permiso interno y el trigger habilitado de descarte. Son efectos observados, no un registro retrospectivo de ejecución conforme a D-01. No se aplicaron migraciones.
- Evolución (`547fe6e`): prueba transaccional en `nh_validacion_aislada` con seis entradas de Social de fecha idéntica, otra área y otro expediente. Se devolvieron las cinco esperadas con desempate descendente por ID. El rollback dejó cero entradas de la prueba.
- Documentos (`2ef5391`): API compilada con 14 respuestas `401 AUTENTICACION_REQUERIDA` para siete rutas, probadas sin token y con token inválido. Pasaron 21 pruebas de frontend, incluida la sesión en carga y descarga de PDF. Descargar como usuario autorizado y denegar por expediente ajeno siguen **NO VERIFICADO**.
- Suites dirigidas: Legal 18/18 y Guardería 15/15. Se ajustaron las interacciones a los controles actuales. Se mantuvieron verificaciones de guardado, versión, confirmación, descarte y ausencia de acciones sin capacidades. Social 11/12: el listado actual no presenta el resumen de riesgo pendiente de catálogo que tenía antes de `031baa7`. La prueba conserva esa expectativa mientras se resuelve el contrato de consulta con A/B.
- Control integral posterior: typecheck web e inventario aprobados; backend 112 aprobadas y ocho omitidas; frontend 271 aprobadas, una fallida (resumen Social) y tres omitidas. El control se detuvo antes de compilar.
- Compilaciones de API y frontend ejecutadas por separado y aprobadas. Los recorridos de React a Neon por rol, las escrituras de formularios y la autorización por expediente siguen pendientes.


## Descarte físico de Ficha Inicial — 2026-12-07

- PostgreSQL 16 desechable: instalación limpia de dos esquemas base y 42 migraciones, incluidas 045 y 046. Se cargaron cinco fichas sintéticas con la semilla 001.
- `test/fixtures/verificar_descarte_inicial.sql` comprobó el descarte por la creadora, la eliminación de ficha, expediente y beneficiaria, la sustitución de auditoría por el evento mínimo y la conservación de otra ficha confirmada. También comprobó el rechazo de un segundo borrador, de una atención sobre un borrador, de una beneficiaria sin ficha, del descarte por otra cuenta y del borrado directo de una confirmada.
- Una dependencia externa protegida hizo fallar el descarte, conservando la ficha y sus secciones. Las pruebas se revirtieron. No se probó el servicio automático ni se ejecutó el SQL en Neon.

## Prueba de descarte de Ficha Inicial — 2026-12-07

- PostgreSQL 16 temporal: dos esquemas base y 42 migraciones aplicables, incluidas 045 y 046 provisionales; cinco fichas sintéticas en borrador. No se modificó Neon.
- En una transacción revertida se comprobó que un segundo borrador inicial para el mismo expediente falla con `23505`.
- Descartar una ficha cambió su estado a `DESCARTADA`, pero conservó la ficha y la beneficiaria; la auditoría de la ficha contenía dos registros con datos completos. El intento de eliminar físicamente la ficha falló por la protección de borrado. Por tanto, la eliminación inmediata y la auditoría mínima acordadas aún no están implementadas.
- No se probó la eliminación de una ficha confirmada ni un flujo integral desde la aplicación. La 046 no debe desplegarse como solución completa de descarte.

## Ensayo local de migración 045 — 2026-12-07

- PostgreSQL 16 temporal: instalación limpia de dos esquemas base y 41 migraciones aplicables, incluida 045. Se conservaron las sustituciones del manifiesto; no se usó Neon.
- Correo: se verificó que una cuenta inactiva y una activa puedan compartir correo, y que reactivar la cuenta anterior falle por unicidad mientras exista otra activa. La prueba se revirtió.
- Reportería: con filas sintéticas insertadas en una transacción con triggers desactivados se comprobó que las dos fuentes modificadas incluyen una ficha inicial confirmada y excluyen una de seguimiento. Esta prueba de consulta no verifica confirmación real ni el bloque de acciones.
- Pendiente: la función de acciones aún consulta hoja evolutiva; el origen de cada acción de Ficha Inicial debe aclararse antes de cambiarla. Se registró D-16 por la unicidad de fichas iniciales descartadas y borradores simultáneos. La migración no ha sido aplicada a Neon.

## Validación de sesiones y esquema en Neon aislado — 2026-12-07

- Base `nh_validacion_aislada`, PostgreSQL 18. Se instalaron los dos esquemas base y las 40 migraciones aplicables. El proyecto de referencia permaneció fuera de la ejecución.
- La semilla se ejecutó dos veces. Permanecieron cinco beneficiarias sintéticas, cinco expedientes y cinco fichas en borrador. Este resultado verifica la persistencia de la semilla, no la creación ni confirmación desde la interfaz.
- Newman ejecutó 109 solicitudes, 107 con el resultado esperado y dos fallidas. Los 22 roles aprobados tuvieron login, consulta de perfil con su rol y logout exitosos. La prueba del permiso `crear:usuarios` dio `200` en Administración General y `403` en los otros 21 roles.
- Administración General renovó el token y obtuvo una credencial nueva. El acceso posterior a logout devolvió `401`. La inactivación de una cuenta sintética revocó su sesión y bloqueó un nuevo ingreso; la reactivación permitió ingresar de nuevo.
- Cinco intentos con credenciales incorrectas devolvieron `401`; el sexto devolvió `429`. Los listados sin sesión devolvieron `401`.
- Con sesión de Secretaría, `GET /api/v1/fichas-iniciales` falló con `42P01` y `GET /api/v1/beneficiarias` con `42703`. La cobertura por expediente, pantallas por rol, escritura por formulario, documentos y reportes con datos confirmados permanece **NO VERIFICADA**.

## Pruebas de admisión y reportería en Neon aislado — 2026-12-07

- Newman: 17 solicitudes, ocho resultados esperados y nueve fallidos. Neon: `nh_validacion_aislada`. Frontend: 11 pruebas aprobadas en tres suites de login, asistente de admisión y cliente de Beneficiarias.
- **FALLIDO — Beneficiarias.** Listado, detalle y búsqueda por nombre devolvieron HTTP 500 con `42703`.
- **FALLIDO — Ficha Inicial.** Listar, abrir, crear y tratar de confirmar un borrador incompleto devolvieron HTTP 500 con `42P01`. La confirmación incompleta debía devolver un rechazo controlado.
- **FALLIDO — Catálogos heredados.** `estados-estudio` y `tipos-acompanante` devolvieron HTTP 500 con `42P01`.
- **APROBADO.** Login y logout de Secretaría y Administración, rechazo del alta sin datos (`400`), listado de países (`200`), restricción de reportería para Secretaría (`403`) y reporte administrativo con total cero al existir solo borradores.
- **Persistencia.** Antes y después había cinco beneficiarias, cinco expedientes, cinco fichas, cero fichas confirmadas y la misma versión de la ficha sintética utilizada. No se observó un alta parcial en los conteos ni un cambio de versión en ese borrador.
- **NO VERIFICADO.** Guardado válido, confirmación completa, pantallas por rol en navegador y recorridos de las demás áreas. El alta y la consulta deben funcionar en el esquema consolidado antes de validar el recorrido completo de admisión.

## Línea base de implementación institucional — 2026-12-07

- `main` en `5526d5c` antes de las correcciones. Inventario de 42 migraciones válido, cinco pruebas aprobadas. El manifiesto no acredita por sí mismo el estado remoto.
- `pnpm run check`: tipos del frontend aprobados, 112 pruebas del backend aprobadas y ocho omitidas. Frontend con 248 aprobadas, tres omitidas y 23 fallidas (13 Legal, cinco Social y cinco Guardería). El control integrado se detuvo antes de compilar.
- Neon `nuevos_horizontes_refactor_pruebas_20261207`, conexión SSL y auditoría de metadatos en solo lectura. Se observaron las tablas de intentos, sesión, recuperación, verificación y limitación pública, junto con el modelo `ficha_atencion`. La comprobación de esos objetos no acredita la ejecución íntegra de las 42 migraciones.
- HTTP sobre backend compilado con Neon en solo lectura: Beneficiarias y Ficha Inicial respondieron `401 AUTENTICACION_REQUERIDA` sin token y con token inválido. El resultado no verifica permisos positivos ni restricciones por registro.
- Dictamen de esta línea base: **NO LISTO PARA IMPLEMENTACIÓN**. Los flujos con escrituras, pantallas por rol, documentos, correcciones, reportes y restauración operativa siguen pendientes de validación integral.

### Diferencias entre entidades y Neon

Se compararon las 29 entidades cargadas por TypeORM con `information_schema.columns`. Los resultados cubren los mapeos de entidades; las consultas manuales necesitan revisión independiente.

| Prioridad | Tabla física esperada por el código | Diferencia confirmada |
| --- | --- | --- |
| P1 | `beneficiaria` | El código mapea `cui`, `pais_cui_id`, `tipo_acompanante_id` y `estado_estudio_id`, retiradas por 042. |
| P1 | `ficha_inicial`, `ficha_inicial_seccion` | Las tablas esperadas fueron renombradas por 038. |
| P1 | `formulario_area` | Faltan `area_id` e `identidad_al_atender`, retiradas por 042. |
| P1 | `documento_area`, `entrada_evolutiva` | Sus entidades aún mapean `formulario_id`, retirado por 041 y 040 respectivamente. |
| P1 | `padre_nino` | El código conserva `nombre`, `cui`, `telefono` y `direccion`, retiradas al normalizar identidad en 040. |
| P1 | `estado_albergue`, `activos_albergue`, `movimiento_albergue` | Falta el catálogo retirado y las columnas `estado_albergue_id` y `trabajador_asignado`. |

Las consultas de reportes de Administración, listado de mujeres, seguimientos y valores «Otros» se ejecutaron en solo lectura. Se utilizó un período sin datos para los tres casos con fechas. La ejecución SQL quedó comprobada; faltan verificar totales con datos sintéticos.

Las compilaciones independientes de backend y frontend finalizaron correctamente. El resultado pendiente del control integrado sigue siendo el de la línea base de interfaz.

### Cobertura de cuentas por rol en Neon

Las capacidades son asignaciones estáticas observadas. La última columna cubre login, pantalla inicial, menú, acciones positivas y negativas, URL directa, verificación de backend y recorrido completo. Sin pruebas por rol, todos esos resultados quedan como **NO VERIFICADO**.

| Rol | Área | Capacidades | Cuentas | Prueba funcional |
| --- | --- | ---: | ---: | --- |
| abogado | Legal | 12 | 4 | NO VERIFICADO |
| administrador_general | General | 15 | 1 | NO VERIFICADO |
| coordinador_albergue | Albergue Temporal | 12 | 1 | NO VERIFICADO |
| coordinador_guarderia | Guardería | 12 | 1 | NO VERIFICADO |
| coordinador_legal | Legal | 17 | 1 | NO VERIFICADO |
| coordinador_medicina | Medicina | 17 | 1 | NO VERIFICADO |
| coordinador_psicologia | Psicología | 17 | 1 | NO VERIFICADO |
| coordinador_trabajo_social | Trabajo Social | 17 | 1 | NO VERIFICADO |
| digitalizador_albergue | Albergue Temporal | 5 | 0 | NO VERIFICADO |
| digitalizador_ficha_inicial | General | 5 | 1 | NO VERIFICADO |
| digitalizador_guarderia | Guardería | 5 | 1 | NO VERIFICADO |
| digitalizador_legal | Legal | 5 | 1 | NO VERIFICADO |
| digitalizador_medicina | Medicina | 5 | 1 | NO VERIFICADO |
| digitalizador_psicologia | Psicología | 5 | 1 | NO VERIFICADO |
| digitalizador_trabajo_social | Trabajo Social | 5 | 1 | NO VERIFICADO |
| directora | General | 4 | 1 | NO VERIFICADO |
| medico | Medicina | 13 | 1 | NO VERIFICADO |
| psicologo | Psicología | 13 | 1 | NO VERIFICADO |
| secretaria | General | 3 | 1 | NO VERIFICADO |
| trabajador_albergue | Albergue Temporal | 9 | 3 | NO VERIFICADO |
| trabajador_guarderia | Guardería | 3 | 1 | NO VERIFICADO |
| trabajador_social | Trabajo Social | 11 | 8 | NO VERIFICADO |

El rol adicional, `digitalizador_albergue`, está aprobado en D-02 y no tenía cuenta asociada. No se creó ninguna cuenta durante esta revisión.

## Auditoría de migraciones en Neon de pruebas — 2026-12-07

- Alcance: conexión de solo lectura al ambiente `nuevos_horizontes_pruebas`; inventario de tablas, columnas, funciones, índices y disparadores; comprobación de precondiciones declaradas por las migraciones `040–044`.
- Resultado: el manifiesto local reconoce 42 archivos (`003–044`), pero la base remota contiene una serie histórica parcial. Se comprobaron objetos presentes de los componentes `051–053`, `055–059`, `061`, `065` y `067`, mientras faltan prerrequisitos y componentes de identidad; `041–044` no están completas.
- Datos que bloquean una ejecución automática: categorías residenciales, totales históricos de Psicología, movimientos de Albergue, identificación anterior y campos JSON que las propias migraciones exigen conciliar. Los conteos no incluyeron nombres, CUI, relatos ni contenido clínico.
- Seguridad: no se ejecutó DDL ni DML, no se descargaron datos y no se alteró el ambiente. La continuación depende de D-15, de un respaldo o punto de restauración confirmado y de la decisión de conservar o reconstruir los datos de prueba.

## Reconstrucción ordenada de migraciones — 2026-12-07

- Inventario: 42 SQL históricos con hash válido; el plan de instalación limpia contiene 40 y conserva el orden del manifiesto. Omite únicamente `025` y `029`, cuyas funciones finales están sustituidas por `042` y `038`. `pnpm run check:migrations` y cinco comprobaciones unitarias aprobaron.
- PostgreSQL local desechable: se verificó una instalación vacía y otra con fixtures de claves históricas. Ambas finalizaron en `044` con 105 tablas y 82 funciones. El segundo recorrido conservó una beneficiaria, un usuario sintético y una ficha migrada. Se corrigieron las secuencias del fixture y se retiró de éste una narrativa que, correctamente, activa la precondición bloqueante de `038`.
- Neon autorizado: se creó `nuevos_horizontes_refactor_pruebas_20261207` sin reemplazar ni modificar `nuevos_horizontes_pruebas`. Se aplicaron los dos esquemas base y las 40 migraciones del plan con detención ante el primer error; no se cargaron fixtures ni cuentas sintéticas.
- Resultado remoto a las 14:30:48 de Guatemala: 105 tablas, 82 funciones, cero beneficiarias, cero usuarios, un área `Albergue Temporal` y presencia de los nueve objetos finales seleccionados de fichas, asignaciones, autorización, identidad, discapacidad, referencias, Guardería y paternidad. La cabecera heredada `ficha_inicial` ya no existe. La base anterior conservó 89 tablas y 39 beneficiarias.
- Regresión del repositorio: tipos web y compilaciones API/web correctos; 5/5 comprobaciones del inventario y 112 pruebas backend aprobadas, con 8 omisiones declaradas por la suite. El `check` global no finalizó: 23 de 274 pruebas frontend fallaron en expectativas de interfaz de Legal, Social y Guardería (textos, enlaces y controles actuales); 248 aprobaron y 3 estaban omitidas. Los archivos de frontend no forman parte de este cambio. La compilación se ejecutó por separado para no presentar el `check` como aprobado.
- Límite: esta reconstrucción no traslada ni concilia los datos históricos del ambiente anterior y no acredita la matriz completa de autorización del backend. La base anterior se mantiene como resguardo operativo para esa decisión independiente.

## Semillas de capacitación — 2026-12-07

- PostgreSQL local desechable: se reconstruyó el esquema hasta `044` y se ejecutaron dos veces las semillas. El resultado idempotente fue 22 roles, 25 acciones, 44 recursos, 210 capacidades, 5 beneficiarias sintéticas, 5 expedientes, 5 fichas iniciales en borrador y 15 registros de auditoría. La segunda ejecución no duplicó filas.
- Límites comprobados: Administración tiene `crear:usuarios`; Dirección no recibió acciones fuera de consultar, imprimir o exportar; Albergue no recibió recursos documentales.
- Neon: roles y matriz se aplicaron a `nuevos_horizontes_refactor_pruebas_20261207` a las 14:46:42 de Guatemala. Se verificaron 22 roles, 25 acciones, 44 recursos, 210 capacidades, cero usuarios y cero beneficiarias. No se ejecutó la semilla de expedientes ni el lote privado de cuentas.
- Seguridad: la semilla de dominio exige nombre exacto de base y actor activo, no crea credenciales y no persiste CUI. El lote externo necesitó, además de `current_database()`, resolver el primer actor auditado; el correo se conserva sin verificar para recorrer primero ese flujo.
- Lote externo adaptado: se conservan las 33 cuentas, contraseña común, hashes, correo y estados originales. Sólo se cambió la guarda de base y el orden/contexto necesario para crear primero al administrador como actor auditado. En PostgreSQL local reconstruido creó 33 empleados, 33 usuarios y 33 auditorías con un único actor administrador; los 33 hashes validaron la contraseña original. Una segunda ejecución abortó antes de modificar filas y los conteos permanecieron en 33. El correo autorizado quedó presente y no verificado, por lo que recuperación requiere ejecutar antes la verificación.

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
