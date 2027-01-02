# Estado de QA tras integrar main

Base revisada: `5d7483c`. La rama local `qa/pruebas-reportes-20261216` avanzó desde `39ec010` sin conflictos. El PR 73 ya había incorporado ese commit a main. Los PR 74 y 75 aportaron los cambios posteriores. Este análisis usa el [informe de segunda ronda](INFORME_QA_GRUPO_4_RONDA_2.md), el [traspaso](TRASPASO_QA_GRUPO_4.md) y las evidencias de [verificación](VERIFICACION_CALIDAD.md). La integración no modificó la base compartida de QA.

| Hallazgo | Estado tras la integración |
| --- | --- |
| QA-01 · Dirección | Implementado. Tablero y consolidado agregados. Los listados nominales y sus rutas de exportación e impresión están restringidos. Revalidar con Dirección y Administración en QA. |
| QA-02 · Emisión del DPI/CUI | Implementado en la captura inicial. Probar el cambio de Pasaporte a DPI/CUI y el valor persistido. |
| QA-03 · Nacionalidad y origen | Pendiente precisar el significado institucional de origen y añadir la explicación en pantalla. |
| QA-04 · Acompañante | Ajuste visual implementado. Falta comprobación en pantallas anchas y estrechas. |
| QA-05 · Residencia extranjera | Implementado el tratamiento de departamento y municipio en captura y guardado. Probar cambio de país en ambos sentidos y confirmación. |
| QA-06 · Estado civil | Pendiente opción «Otro» y persistencia del detalle libre. |
| QA-07 · Edad de la persona agresora | Servidor limitado a enteros de 0 a 100. Queda aplicar el límite durante la entrada y validar los extremos en la interfaz. |
| QA-08 · Hijas e hijos | Límite de DPI/CUI implementado. Pendiente fecha desconocida con edad aproximada y actualización posterior. |
| QA-09 · Error 500 del paso Familia | El formato de ingreso mensual se valida antes de escribir. La causa exacta de la solicitud original sigue sin confirmarse. Repetir el guardado en QA. |
| QA-10 · Narrativas | Abierto. Revisar la visibilidad de la acción frente a la existencia de una ficha confirmada accesible y verificar el 404. |
| QA-11 · Selección múltiple | Abierta la mejora visual con casillas. La selección múltiple de violencia, medios y referencias ya existe. |
| QA-12 y QA-13 · Catálogos | Implementados los valores compatibles y la migración 066. Reprobar las opciones afectadas contra el catálogo de QA. |
| QA-14 · Obligatorios de Ficha Inicial | Parcial. Se marcaron medios de agresión. Main orienta al campo de alfabetismo pendiente. Falta revisar los ocho pasos y las condiciones de cada campo. |
| QA-15 · Entrevista | Implementada la pregunta con la identidad de la cuenta creadora. Queda por decidir si se debe registrar por separado a otra persona entrevistadora. |
| QA-16, QA-21, QA-25 y QA-29 · Alta por área | El alta común cambió. Hay evidencia de un borrador médico creado en QA. Falta comprobar Psicología, Legal y Trabajo Social, además de los controles de acceso de cada coordinación. Legal y Social exigen Ficha Inicial confirmada. |
| QA-17 · Hoja evolutiva | Pendiente reproducir el 403 y verificar capacidad, área y alcance. |
| QA-18 y QA-19 · Registro de hijos y fichas infantiles | Guardería incorpora gestión por hijo. Falta verificar el registro desde el perfil compartido según el rol y el recorrido completo de fichas infantiles de Medicina con un hijo vinculado. |
| QA-20 · Alta de Ficha Inicial sin identificador | Abierto. Falta obtener la respuesta HTTP y establecer si la escritura llegó al servidor. |
| QA-22 · Fecha de Legal | Precarga editable implementada. Verificar conservación al reabrir. |
| QA-23 y QA-26 · Navegación y borradores de Legal | Main conserva borradores propios y mejora su recuperación. Revisar si la navegación refleja con claridad cuándo se guardaron los cambios y completar el ciclo real de reapertura. |
| QA-24 · Campos obligatorios de Legal | Se marcaron campos de detalle para confirmar. Falta revisar cabecera e indicadores de las cuatro páginas. |
| QA-27 y QA-28 · Trabajo Social | Validación por página y selector de área implementados. Reprobar el guardado y la reapertura en QA. |
| QA-30 · Coordinaciones | Main aplica el ámbito de fichas por área en el menú y las rutas. La consulta de confirmadas tiene reglas propias. Falta probar cada rol y resolver la diferencia sobre la asignación al crear. |
| QA-31 · Albergue | Mejoras de navegación y permisos integradas. Hay evidencia de consulta, salida y retorno en QA. Revalidar el despliegue y los recorridos que indica ÁR-05. |
| QA-32 · Guardería | Módulo, búsqueda, fichas, responsables y vínculos implementados en main. Las migraciones 067 a 070 tienen comprobación local documentada. Falta validar la versión desplegada con los roles de Guardería. |
| QA-33 · Tableros de coordinación | Aplazado por decisión del usuario. |

## Prioridad para continuar

1. Resolver con el equipo la diferencia en el alta de coordinaciones. El informe de QA previa confirmó creación con expediente asignado. La nueva decisión D-25 de main permite el alta común con expediente activo y capacidad del área, sin exigir asignación personal ni referencia interna. Probar la política que se confirme con un caso asignado, uno sin asignar y uno de otra área.
2. Verificar el historial de migraciones de QA, en particular 067 a 070, y ejecutar recorridos con casos ficticios de Guardería, Medicina, Psicología, Legal y Trabajo Social. Priorizar creación, reapertura, confirmación y denegaciones esperadas.
3. Atender bloqueos de captura y trazabilidad. Fecha de nacimiento desconocida, alta sin identificador, Hoja evolutiva y narrativas. Después completar los indicadores de obligatoriedad y las mejoras visuales.

## Verificación local de esta integración

Pasó pnpm run check con cinco pruebas de inventario, 246 pruebas de backend, 375 de frontend, chequeo de tipos y ambas compilaciones. La suite omitió ocho pruebas de backend y tres de frontend. El inventario local llega a la migración 070. Estas pruebas no acreditan el estado de la base de QA.

## Seguimiento del punto 1

La creación por una capacidad de Coordinación exige ahora autorización del área y asignación personal vigente al expediente en esa área. Las capacidades operativas independientes conservan su regla de alta. Se verificaron siete casos con la consulta real de autorización en PostgreSQL local con datos ficticios. Pasaron las 26 pruebas del módulo compartido y compiló la API. Falta reproducir los recorridos completos por rol en QA.

## Estado de migraciones en QA

Se consultó en modo de solo lectura la base configurada para QA. Los efectos comprobados de la 064 y la 065 están presentes. La consulta del catálogo para la 066 no encontró las tres categorías esperadas. Las tablas probadas de la 068 y la 070 están ausentes, y los permisos de la 067 y la 069 para el rol Trabajador de Guardería no están instalados. El CUI de responsables sigue siendo obligatorio, otra diferencia con la 069. Estas comprobaciones acreditan el estado observado del esquema y los permisos. El historial de ejecución debe cotejarse con el registro del ambiente.

Orden del tramo pendiente, sujeto a cotejar ese historial:

1. `066_catalogo_tipos_violencia.sql`
2. `067_crear_ficha_inicial_trabajador_guarderia.sql`
3. `068_documentos_y_vinculos_guarderia.sql`
4. `069_operacion_fichas_guarderia.sql`
5. `070_guarderia_gestion_por_hijo.sql`

El inventario local verificó los 68 archivos y aprobó sus cinco pruebas. La base de QA quedó en solo lectura durante la revisión. El recorrido real de Guardería requiere actualizar la base compartida con la autorización del responsable del ambiente.

Actualización posterior: las migraciones 066 a 070 se aplicaron y se verificaron en nuevos_horizontes_qa. Consultar la bitácora en HISTORIAL_DOCUMENTAL.md. Queda pendiente el recorrido de escritura autenticado.

## Prueba reversible de Guardería en QA

Se probó el repositorio compilado contra nuevos_horizontes_qa con el rol efectivo Trabajador de Guardería del grupo 4 y un expediente ficticio con Ficha Inicial confirmada. La prueba creó el borrador, lo reabrió mediante la consulta autorizada y comprobó que conservaba a la misma persona menor de edad. El servidor rechazó la confirmación sin responsable. Tras registrar un responsable ficticio con pasaporte, la ficha se confirmó y volvió a consultarse con el mismo vínculo.

Se revirtió la transacción y una consulta posterior confirmó que el formulario de prueba ya no existía. El ensayo ejercitó la autorización y persistencia del repositorio. Queda pendiente probar el recorrido por HTTP y en navegador con una sesión iniciada, así como repetirlo con Coordinación de Guardería y un expediente asignado.

### Coordinación de Guardería y consulta HTTP

- El repositorio denegó el alta con estado 403 en un expediente ficticio sin asignación. Con una asignación vigente agregada dentro de la transacción, permitió crear y reabrir el borrador, registrar un responsable ficticio, confirmar y volver a consultar la ficha con el mismo menor vinculado.
- Se revirtió la transacción y se comprobó por separado que la ficha y la asignación de prueba no persistieron.
- La API local conectada a QA devolvió HTTP 200 al iniciar sesión, consultar perfil, consultar hijos del expediente ficticio, consultar fichas del menor y cerrar sesión con Coordinación de Guardería del grupo 4. La consulta HTTP no creó fichas. Queda pendiente el recorrido completo de escritura desde el navegador.

### Creación y confirmación autenticadas por HTTP

La API local conectada a QA probó el ciclo completo con la cuenta de Trabajador de Guardería del grupo 4 y un expediente ficticio. Inicio de sesión 200, alta del borrador 201, reapertura 200, confirmación sin responsable 400 DATOS_INVALIDOS, alta de responsable 201, relectura de versión 200, confirmación 201, reapertura 200 y cierre de sesión 200. Se comprobó que el borrador y la ficha confirmada conservaron al mismo menor.

El arnés dirigió los repositorios de fichas y responsables a una transacción de prueba. Se revirtió y una consulta independiente confirmó que la ficha no persistió. La prueba cubre el transporte HTTP, la sesión, las validaciones y el guardado. El recorrido visual con el navegador sigue pendiente.

### Navegación a las fichas infantiles

Con una sesión real de Trabajador de Guardería se comprobó que el expediente ficticio muestra el acceso Ver fichas. El historial mostró un 404 para el menor seleccionado, con solicitud SOL-2c10cb3c-2b93-400e-8259-c572da921de6. La API usa ese mismo 404 cuando la consulta autorizada devuelve cero fichas. La interfaz presenta un listado vacío para ese caso únicamente si el listado autorizado de hijos confirma que el menor puede inscribirse y la admisión está confirmada. Se habilitó la ruta del editor. La comprobación visual todavía no cubre el guardado y la confirmación. El recorrido de escritura por HTTP se verificó por separado en la prueba reversible anterior.

### Verificación automatizada del guardado y la confirmación

La compilación de API y web terminó correctamente. Pasaron 26 pruebas de Guardería, incluidas la navegación desde Ver fichas, el guardado y la confirmación simulados en la interfaz y el tratamiento del 404 solo cuando el menor es elegible para la primera ficha.

Se amplió la prueba de React con HTTP y PostgreSQL para confirmar desde la interfaz y verificar después que la ficha conserva el mismo menor. El ejecutor con PostgreSQL desechable falló antes de poder verificar ese recorrido. El cliente de pruebas envía las solicitudes sin sesión y la API devuelve 401. La suite también detectó una consulta a la antigua tabla new_horizons.ficha_inicial, ausente en el esquema migrado. Resultado de esa ejecución, 2 pruebas aprobadas y 29 fallidas. La ejecución se hizo en un clúster aislado, detenido por el ejecutor. Sigue pendiente validar la confirmación en navegador con sesión real.

### Actualización del laboratorio autenticado

El ejecutor instala los roles y la matriz institucional en PostgreSQL desechable. Inicia sesión con Trabajador de Guardería y una contraseña generada para esa ejecución. Se reemplazó la consulta a la tabla antigua por ficha_atencion con filtro INICIAL. La prueba enfocada usa los controles actuales del formulario, fecha sin hora y parentesco del catálogo. Puede ejecutarse con scripts/test-guarderia-consultas.ps1 -Port 45432 -NombrePrueba 'La vista React'.

La suite histórica autenticada registró 10 pruebas aprobadas y 21 fallidas. Quedan casos que todavía esperan acceso de una identidad técnica, operaciones entre áreas o contratos previos. Las 26 pruebas de interfaz y cliente HTTP y la comprobación de tipos de la web pasaron.

### Resultado de la prueba enfocada

La prueba automatizada de la interfaz React pasó con sesión, API y PostgreSQL reales en el laboratorio desechable. Guardó el borrador, abrió la ficha persistida, registró una responsable, actualizó la fecha con la versión vigente y confirmó desde la interfaz. La pantalla quedó en solo lectura y una consulta independiente devolvió la misma ficha en estado CONFIRMADO, vinculada al mismo menor. PostgreSQL confirmó también la fecha actualizada. Esta ejecución usó el DOM de pruebas de React. Sigue pendiente repetir el recorrido manual en un navegador con el ambiente compartido y actualizar los casos de la suite histórica que todavía fallan.

### Nueva revisión de la suite histórica

La ejecución autenticada completa obtuvo 15 pruebas aprobadas y 16 fallidas. Se actualizaron las expectativas para el listado con capacidades por menor, la consulta de configuración, la identidad histórica del niño, el rechazo de otro expediente, la necesidad de registrar una responsable antes de confirmar y el acceso a fichas descartadas. La prueba React con sesión, API y PostgreSQL volvió a pasar dentro de la suite completa.

Sigue pendiente revisar los 16 fallos. Una solicitud de alta con un identificador de catálogo fuera de rango devolvió HTTP 500 en lugar de 400, solicitud SOL-23d31014-90f6-4ea3-b5f8-45836588b2b9. Otros casos dependen de expectativas de permisos antiguos, datos compartidos entre pruebas o una inyección de fallos que ya no alcanza el repositorio empleado. No se ha comprobado todavía que todos correspondan a pruebas desactualizadas.

En esta revisión el navegador quedó en la pantalla de inicio de sesión y los servidores locales de los puertos 5517 y 5520 no estaban escuchando. Queda pendiente volver a iniciar el ambiente compartido y comprobar allí el recorrido visual completo.

### Estado para integración a main

El alta y la edición validan los identificadores de PostgreSQL. Guardería comprueba además que las referencias de etnia y escolaridad existan antes de guardarlas. La prueba de integración verificó que los identificadores fuera de rango y las opciones inexistentes devuelven HTTP 400. El flujo automatizado de React con una sesión real volvió a guardar, reabrir y confirmar una ficha vinculada al mismo menor.

En la última ejecución completa antes de corregir la sintaxis del ensayo de reversión, la suite histórica obtuvo 20 pruebas aprobadas y 11 fallidas. Sigue pendiente revisar los casos de documentos PDF, permisos y auditoría de responsables y el flujo de padres. La prueba manual de Guardería en el navegador del ambiente compartido también está pendiente. Esta entrega se integra con los pendientes abiertos por indicación del usuario.
