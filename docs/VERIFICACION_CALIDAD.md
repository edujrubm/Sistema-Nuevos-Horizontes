# Verificación y calidad

## Alta médica por permiso del área — 2026-12-31

En el frontend de QA, `qa.medico` creó y confirmó la Ficha Inicial ficticia 37 de Persona Sintética Jacaranda QA. El primer intento de crear Medicina Mujer se denegó: la cuenta tenía gestión de fichas médicas pero carecía de asignación vigente al expediente 37. Tras aplicar la regla de D-25 al alta común, se repitió la operación en `http://localhost:5173/beneficiarias/44/medicina`. El editor abrió la variante `MEDICINA_MUJER`, formulario 29, versión 2, en estado Borrador.

El caso acredita el alta sin asignación personal. Jacaranda ya tenía referencia a Medicina, por lo que el recorrido no prueba un expediente sin referencia. El código del alta no consulta referencias. Pasaron 13 pruebas dirigidas del repositorio y servicio compartidos, la compilación de la API y `git diff --check`.

## ÁR-05 · Consultas de Albergue por rol — 2026-12-31

Newman probó la API local compilada desde `2d33df9`, conectada a `nuevos_horizontes_qa` en Neon. Las dos cuentas sintéticas iniciaron sesión, recuperaron su perfil y recibieron sus capacidades con HTTP 200. Las sesiones del ensayo se revirtieron y se comprobó su ausencia.

| Operación | Trabajador de Albergue | Coordinación de Albergue |
| --- | --- | --- |
| Resumen | 200 · `SOL-9e00f06e-9926-463f-ba84-647ef08562f5` | 200 · `SOL-5b375ac1-6b8b-4552-a96b-a3fbf39cbae1` |
| Listado de estancias | 200 · `SOL-8cc7a36d-4797-4bb2-a394-629fd822bf6e` | 200 · `SOL-b107304c-983a-4988-aba9-c6a904ac47c5` |
| Historial | 200 · `SOL-3feca0c0-5b6b-43a8-9d94-f835a3b20f30` | 200 · `SOL-bc4ea58e-6567-4dc5-885d-86a976442fa7` |
| Movimientos | 200 · `SOL-9fb7052d-4906-4fb7-9d92-45f661b34068` | 200 · `SOL-d8c34f6b-5606-4847-a7e0-e06b152409de` |
| Salidas temporales pendientes | 200 · `SOL-d5758c7c-bbbe-40fe-93f3-9ae3950565ec` | 200 · `SOL-54f1b1df-b4a2-4820-8d31-880c60da3483` |
| Detalle de una misma estancia sintética | 200 · `SOL-7c4b9815-10a0-42cc-a77e-52a77f08e8e7` | 200 · `SOL-5964027a-afb3-4658-81dc-8cabfa1f56a5` |
| Egreso, control de autorización | 403 `ACCESO_DENEGADO` · `SOL-2e53c840-3fc1-4180-84a3-d4652222fa89` | Capacidad confirmada en sesión. El ensayo no ejecutó un egreso. |

El control de consulta de movimientos sin credenciales devolvió HTTP 401 `AUTENTICACION_REQUERIDA` (`SOL-73b4c573-a939-42a5-97b7-d653c13a8550`).

La consulta de solo lectura en Neon verificó el efecto de la 065: ambos roles tienen `consultar:movimientos_albergue`. Coordinación conserva la gestión y el egreso. El trabajador conserva `registrar:movimientos_albergue` y carece de gestión y de confirmación de egreso. También se confirmó la capacidad de estancias del trabajador prevista por la 064. Pasaron el inventario y los hashes de las migraciones. Se comprobó el efecto en la base, sin acreditar un registro histórico de ejecución ni reaplicar la 065.

Pasaron 11 pruebas de interfaz en cuatro archivos, con cobertura de redirección al panel para ambos roles y consulta de retornos sin controles de gestión.

Recorrido en navegador en `http://localhost:5173`. El usuario inició sesión con cada cuenta y devolvió el control una vez abierto el panel.

| Control de interfaz | Trabajador de Albergue | Coordinación de Albergue |
| --- | --- | --- |
| Inicio y Concurrencia | Se observó `/albergue` con 2 personas activas y 1 estancia activa, «Persona Sintética Aurora». | Se observó `/albergue` con el mismo resumen y la misma estancia. |
| Historial | Mostró ingreso, salida temporal y retorno de la estancia sintética. | Mostró los mismos tres eventos. |
| Salidas y retornos | Abrió la consulta de pendientes sin formulario de registro. | Mostró el formulario «Registrar salida temporal» y la estancia sintética en el selector. |
| Egresos | El menú no ofreció «Egresos». | El menú abrió «Egreso definitivo» y el selector mostró la estancia sintética. |

La consulta devolvió cero retornos pendientes en ambas vistas, por lo que quedó sin comprobar en navegador el botón de retorno de una fila pendiente. La prueba de Coordinación llegó a los formularios de salida y egreso. No se enviaron operaciones de escritura. Los HTTP e identificadores de solicitud de la tabla anterior corresponden a Newman. Hoja evolutiva conserva su verificación independiente dentro de ÁR-05.

### ÁR-05 · Intento de salida y retorno con la estancia sintética

En `http://localhost:5173/albergue/movimientos`, Coordinación seleccionó la estancia sintética 1 y envió una salida con destino «Prueba sintética QA ÁR-05» y una persona externa ficticia. La pantalla mostró «No fue posible registrar la salida» y «No tienes permiso para realizar esta acción». La lista siguió vacía.

| Control reproducido con Newman, API local conectada a Neon QA | Resultado |
| --- | --- |
| Coordinación registra salida temporal | 403 `ACCESO_DENEGADO` · `SOL-a4c87183-7783-4cc4-be08-4884bcbd26f9` |
| Coordinación solicita retorno | 403 `ACCESO_DENEGADO` · `SOL-12adfe71-1a38-4b65-812a-d2b831cf538a` |
| Trabajador solicita retorno | 403 `ACCESO_DENEGADO` · `SOL-b0a54ac6-7bcc-4657-a35d-ae7b819a0173` |
| Ambos consultan salidas pendientes | 200, cero filas · trabajador `SOL-3b827646-ef42-47a3-bc66-303525c8f11a`, Coordinación `SOL-18d6f0d8-8f51-465e-ac0c-a9abeee23fbd` |

Se verificó la reversión de ambas sesiones del ensayo inicial. Las rutas POST de salida temporal y retorno carecían de una política de permiso explícita en el controlador, por lo que el guard las denegaba antes de llegar al servicio, incluso con la capacidad de gestión de Coordinación.

### ÁR-05 · Reprueba tras corregir los permisos de movimientos

Con el backend compilado desde `2d33df9` más la corrección local, Newman repitió el flujo en una API local conectada a Neon QA. Ambas cuentas sintéticas operaron sobre la misma estancia activa (ID 1) usando una transacción reversible. Las rutas de registro exigen `gestionar:movimientos_albergue`. El listado de pendientes usa `consultar:movimientos_albergue`. La matriz instalada ya tiene ambas capacidades para los roles correspondientes.

| Operación | Resultado y `X-Id-Solicitud` |
| --- | --- |
| Trabajador intenta registrar la salida | 403 `ACCESO_DENEGADO` · `SOL-298f1429-bba7-4ee0-8af5-d40278c54bec` |
| Coordinación registra la salida | 201 · `SOL-80ccd99b-d965-4b85-a6fc-a119af08bd15` |
| Trabajador consulta pendientes y encuentra la salida nueva | 200 · `SOL-3bf9a014-6ea2-474d-858f-45560245d58c` |
| Trabajador intenta confirmar el retorno de esa salida | 403 `ACCESO_DENEGADO` · `SOL-79ad5b02-fd46-464d-a9d0-dd52286029cb` |
| Coordinación relee la salida pendiente y confirma el retorno | Consulta 200 · `SOL-32c8915b-f682-41cc-bf9f-ce594f4ca360`. Retorno 201 · `SOL-8bd40ebd-c062-4a11-9c16-3f4daa97320a` |
| Trabajador vuelve a consultar y la salida ya no está pendiente | 200 · `SOL-a3d5fdf8-4c62-45be-8f87-cca4867604a7` |
| Coordinación consulta el historial | 200 · `SOL-38151650-c258-4534-9997-0d4522c728c4`. PostgreSQL confirmó los eventos `SALIDA_TEMPORAL` y `RETORNO` para el mismo movimiento. |

Pasaron cinco pruebas de permisos de backend, cinco del formulario de movimientos y la compilación de la API. La prueba de interfaz con una fila pendiente confirma que el trabajador la ve sin botón para registrar el retorno y que Coordinación puede abrir la confirmación. El ciclo completo con datos de QA se verificó mediante Newman. Al revertir, se comprobó la ausencia de las dos sesiones, el movimiento y sus eventos del ensayo.

En el frontend de QA, a las 17:53 de Guatemala, la sesión de Coordinación obtuvo «Salida temporal registrada» tras reintentar. «Retornos pendientes» mostró «Persona Sintética Aurora», destino «Prueba sintética QA ÁR-05» y el botón «Registrar retorno». Al iniciar sesión con `qa.trabajador_albergue`, el resumen indicó un retorno pendiente y «Salidas y retornos» mostró esa misma fila sin «Registrar retorno» ni «Confirmar retorno». Falta confirmarla con Coordinación en el navegador.

Durante la consulta con el trabajador, «Movimientos recientes» mostró `qa.administrador_general` como responsable de la salida que se envió desde la sesión de Coordinación. La atribución del evento queda pendiente de verificación.

### ÁR-05 · Confirmación de retornos por el trabajador

La instrucción posterior del usuario habilitó el retorno para el trabajador con `registrar:movimientos_albergue`. Coordinación conserva el acceso por `gestionar:movimientos_albergue`. La salida temporal sigue exigiendo gestión. La comprobación anterior del botón ausente corresponde a la regla sustituida.

En una API local conectada a Neon QA, Newman usó la salida sintética pendiente de la estancia 1 (movimiento 3). El trabajador vio la fila (200, `SOL-bd0a41e0-bcfe-477f-9f4c-7588d89c52df`), confirmó el retorno (201, `SOL-8751ca3d-a445-48dc-95c2-bf343318259e`) y comprobó que la fila salió de pendientes (200, `SOL-7fff7c80-8fd0-43cf-bab6-1ca4d34efdf1`). Su intento de registrar una salida recibió 403 (`SOL-b4b1ceda-5745-475a-9100-bca3cc696f66`). Después de revertir el primer retorno, Coordinación confirmó la misma salida (201, `SOL-6595df9a-4a3f-4390-8006-8d77d055ddc2`) y comprobó que salió de pendientes (200, `SOL-5ecb6666-3f8d-40ee-97db-33321974cb85`).

Se revirtieron las dos sesiones y ambas confirmaciones de prueba. La salida original y su evento se conservaron. Pasaron 22 pruebas dirigidas de backend, cinco de la pantalla de movimientos y ambas compilaciones.

**Verificación en navegador, 2026-12-31, 18:00 de Guatemala.** En `http://localhost:5173/albergue/movimientos`, con la sesión de `qa.trabajador_albergue`, se abrió «Registrar retorno» en la fila de Persona Sintética Aurora (destino «Prueba sintética QA ÁR-05», salida a las 17:53) y se pulsó «Confirmar retorno». La fila desapareció y la pantalla mostró «No hay retornos pendientes». En Historial apareció el evento «Retorno» de la misma persona a las 18:00, con motivo «Retorno de beneficiaria», junto a la salida ya registrada. El retorno quedó confirmado en QA. Los identificadores HTTP consignados arriba corresponden a Newman.

**Hallazgo de auditoría.** Historial atribuyó el retorno a `qa.administrador_general`, aunque se ejecutó con la sesión del trabajador. Se repitió la discrepancia observada en la salida. La evidencia anterior se conserva para documentar el incidente.

### ÁR-05 · Auditoría del usuario que ejecuta cada movimiento

La API corregida toma el usuario de la sesión autenticada y lo usa en la transacción de salida o retorno para registrar el evento, los movimientos de acompañantes y las revisiones de PostgreSQL. No requiere migración.

Newman ejecutó el recorrido con la API local corregida conectada a Neon QA, sobre la estancia sintética 1 y con un acompañante sintético. Coordinación registró la salida (201, `SOL-cdf0dfe5-48d7-456f-a765-68dd2079d2b5`) y el trabajador confirmó el retorno (201, `SOL-d540b7cc-12a4-4024-b3a0-c8b2e3c6dde2`). La fila desapareció de pendientes (200, `SOL-a9b0948b-ad5f-4103-a5d8-877b639521dc`).

El historial (200, `SOL-780241ae-73ac-4452-a811-b48a51a63a6d`), los eventos, los movimientos del acompañante y las revisiones de ambas operaciones atribuyeron la salida a `qa.coordinador_albergue` y el retorno a `qa.trabajador_albergue`. Pasaron 11 pruebas dirigidas y la compilación de la API. Se verificó la reversión de las sesiones, el movimiento, los eventos y las revisiones de prueba. Los eventos históricos conservan la atribución original. La comprobación de esta corrección se hizo por API y PostgreSQL.

**Verificación en navegador, 2026-12-31.** En `http://localhost:5173`, la sesión de Coordinación registró la salida de Persona Sintética Aurora con destino «Prueba de auditoría QA ÁR-05». La fila apareció en «Retornos pendientes». Tras cambiar a `qa.trabajador_albergue`, se abrió esa misma fila, se pulsó «Registrar retorno» y luego «Confirmar retorno». La lista mostró «No hay retornos pendientes». En Historial se cotejaron los dos eventos de la misma persona:

| Evento | Hora de Guatemala | Responsable que mostró Historial |
| --- | --- | --- |
| Salida temporal, motivo «Prueba de auditoría QA ÁR-05» | 18:08 | `qa.coordinador_albergue` |
| Retorno, motivo «Retorno de beneficiaria» | 18:09 | `qa.trabajador_albergue` |

La corrección de atribución quedó verificada en el frontend de QA. La salida y el retorno de esta prueba quedaron registrados en el ambiente.

## Q1 · Cierre manual y recuperación por vencimiento — 2026-12-31

Se ejecutó el frontend local con la API Nest conectada a `nuevos_horizontes_qa` y solicitudes registradas por Newman. Las sesiones de prueba se revirtieron. El borrador ficticio existente se consultó en lectura.

| Recorrido | Resultado observado | Solicitudes |
| --- | --- | --- |
| `qa.coordinador_guarderia` cierra desde Fichas confirmadas | La pantalla protegida desapareció y se abrió el ingreso mientras la revocación seguía pendiente en el frontend. La API confirmó el cierre con HTTP 200. | Logout `SOL-0bc98719-25f0-4ad1-9a84-2afc02098a33` |
| La misma cuenta vuelve a ingresar | Abrió Beneficiarias. | Login `SOL-bb5c7d28-915d-40c6-8d12-a9762f018cd2`, capacidades `SOL-83924f68-9bab-469b-b186-70e827a7a80c` |
| Vence la sesión de `qa.secretaria` mientras tiene abierto `SYN-FI-003` | Se simuló el vencimiento en el reloj del cliente. Se mostró el aviso de sesión terminada. Tras autenticarse, abrió el mismo borrador en su versión 3 guardada. | Lectura previa `SOL-09eed5ca-f620-4a38-a8cf-d563c547de17`, 401 durante el vencimiento `SOL-f6ee74b7-ad61-4e52-9018-f1e7bf305b2a`, nuevo login `SOL-c24d32ac-c632-4e46-8aef-b805eca3aa76`, relectura `SOL-01020daf-fb33-4018-b10c-55f360f3b7a7` |

`pnpm run check` aprobó los tipos, 240 pruebas del backend, 376 del frontend y ambas compilaciones. La suite omitió ocho pruebas del backend y tres del frontend. Las pruebas de regresión verifican también que un 401 de una solicitud anterior conserva la nueva sesión. Queda comprobar la versión desplegada.

## ÁR-04 · Inicio de Coordinación de Guardería — 2026-12-31

Se reportó que Coordinación de Guardería no mostraba una pantalla al iniciar. La consulta de solo lectura en QA encontró activas la cuenta principal y las tres numeradas del rol. La cuenta `qa.coordinador_guarderia` recibió 14 capacidades por API. Entre ellas `consultar:perfil_compartido`, `crear:ficha_inicial`, `confirmar:ficha_inicial`, `consultar:fichas_area`, `crear:fichas_guarderia`, `editar:fichas_guarderia` e `inscribir:datos_infantiles`.

| Operación con `qa.coordinador_guarderia` | HTTP | `X-Id-Solicitud` |
| --- | --- | --- |
| Inicio de sesión | 200 | `SOL-99da7835-d6ba-486e-b4d1-0a8869e49d49` |
| Perfil de sesión | 200 | `SOL-b7f6294e-3a81-4902-bb10-b3970cab87d1` |
| Capacidades | 200 | `SOL-5d4e79dc-4a8a-4925-a609-f373569dc5fe` |
| Listado de Beneficiarias | 200 | `SOL-4cdc3998-a209-4bcb-8a17-c481fb4ff2b4` |
| Consulta de niñez de Guardería en `SYN-FI-001` | 200 | `SOL-b527e332-ea7c-48d3-b47b-f573eb52467f` |

La prueba inicial de navegación de React, con las capacidades de QA, abrió Beneficiarias desde la ruta raíz y mostró Nueva ficha inicial y Borradores. Guardería se abre desde el expediente de la beneficiaria. Newman usó la API local conectada a QA y la sesión se revirtió.

La captura posterior confirmó que `qa.coordinador_guarderia` estaba en el contexto de Albergue y veía el rechazo del frontend. El inicio de sesión retomaba la ruta protegida desde la que se solicitó autenticación. Si pertenecía a Albergue, el guard la bloqueaba y el menú lateral solo evaluaba enlaces de esa área. La corrección lleva a la pantalla inicial autorizada cuando la ruta retomada tras el login está denegada. Para una visita directa con sesión vigente se mantiene el aviso de acceso denegado y se muestran las entradas de Admisión disponibles si la cuenta carece de acceso a Albergue. Pasaron 18 pruebas de autenticación y navegación, el chequeo de tipos y la compilación. El control de reingreso recuperó el borrador propio usando el campo vigente de observaciones. Queda verificar la corrección en el frontend desplegado.

En una segunda prueba manual, el expediente mostró enlaces de Trabajo Social, Legal, Referencias, Medicina y Psicología a `qa.coordinador_guarderia`. La interfaz usaba `consultar:fichas_area` como permiso transversal. Ahora Seguridad entrega el área de cada concesión de `fichas_area` y el frontend la aplica tanto al mostrar enlaces como al abrir rutas directas, según D-24. Se conserva Ficha Inicial según D-31. La verificación en QA debe abrir un expediente ficticio con la cuenta de Guardería, contrastar el enlace Guardería con las rutas de las otras áreas y comprobar que los historiales infantiles siguen disponibles para su propia coordinación.

`pnpm run check` aprobó el inventario de migraciones, los tipos web, 240 pruebas API, 375 pruebas web y ambas compilaciones. La suite omitió ocho pruebas API y tres web. Se probó el rechazo de siete rutas de otras áreas, el enlace propio de Guardería y el historial infantil de cada coordinación. La comprobación con el frontend desplegado sigue pendiente.

## Consulta de movimientos de Albergue — 2026-12-31

Las pruebas específicas verifican las capacidades declaradas en las consultas de movimientos, la independencia del egreso y la vista de retornos sin controles de gestión; pasaron nueve pruebas de frontend y tres de backend. Pasaron también inventario de migraciones, tipos y compilación. El `check` completo pasó 239 pruebas de backend y 362 de frontend, pero falló una prueba existente de Admisión que busca «Lugar de nacimiento»; ocho pruebas de backend y tres de frontend se omitieron. La migración 065 no se ejecutó en PostgreSQL durante esta verificación; queda pendiente su ensayo y despliegue. El usuario informó que la 064 ya fue aplicada en Neon, sin verificación independiente.

## ÁR-03 · Hijo guardado en un borrador de Secretaría — 2026-12-30

El usuario reportó que un hijo agregado desde Familia en un borrador de Secretaría no aparecía en el perfil compartido. Con Newman y una API local conectada a `nuevos_horizontes_qa`, se guardó un hijo ficticio en Familia y se verificó que reaparecía al consultar el borrador. El expediente activo carecía de derivación y asignación vigentes. Las tres cuentas pudieron abrir el perfil compartido. La ficha y las sesiones de prueba se revirtieron.

| Cuenta y operación | HTTP | `X-Id-Solicitud` | Resultado |
| --- | --- | --- | --- |
| `qa.secretaria` · Guardar Familia | 200 | `SOL-970a2b98-21af-44d7-b7c7-4589597983e8` | El guardado devuelve el hijo. |
| `qa.secretaria` · Reabrir el borrador | 200 | `SOL-2eb190b1-ad69-46e8-ace1-1ef5ca4bcfb1` | El borrador contiene al mismo hijo. |
| `qa.secretaria` · Listado infantil del perfil | 403 | `SOL-a73127e9-879f-4a58-b14b-c3ec1e036101` | La cuenta carece de `consultar:datos_infantiles`. |
| `qa.medico` · Listado infantil del perfil | 200 | `SOL-482f6dc3-45ed-415e-b0e1-1a78408e9694` | Lista vacía. La cuenta tiene capacidad, pero el caso está fuera de su alcance. |
| `qa.psicologo` · Listado infantil del perfil | 200 | `SOL-3590fdf2-c610-4fcc-934d-273d6b8cab2a` | Lista vacía por la misma condición. |

Para comprobar la captura de Secretaría, guardar y reabrir Familia con la cuenta autora. Para comprobar el listado de Médico y Psicólogo, usar un expediente activo con ficha confirmada, referencia interna al área correspondiente y asignación vigente a cada profesional. El historial infantil de Coordinación se verifica por separado. Este incidente conserva el aviso de lista vacía fuera de alcance como hallazgo de interfaz.

## Persona enlace opcional en Residencia — 2026-12-29

La casilla «Hay una persona enlace» empieza desmarcada si el borrador carece de contacto y se recupera marcada si ya hay datos. Desmarcarla oculta nombre, parentesco, detalle de «Otro» y teléfonos. Al guardar, el comando `residencia.tienePersonaEnlace: false` vacía esos campos sin perder el resto de Residencia. La integración comprobó la reapertura sin datos de contacto y la conservación del teléfono de casa y la colonia. Pasaron 31 pruebas de frontend, 30 de backend, 13 de integración con PostgreSQL desechable, el chequeo de tipos y ambas compilaciones.

## Identificación en Fichas confirmadas — 2026-12-29

La bandeja muestra nombre y documento de identificación de la ficha firmada. El documento sale de la fotografía de atención y se presenta como DPI/CUI, pasaporte u otro documento. Si esa ficha carece de documento, la celda muestra un guion. Para una ficha histórica sin nombre en la fotografía se usa el nombre del perfil. La API conserva el límite de cuenta firmante y expediente activo. Pasaron 7 pruebas de navegación e interfaz, 30 de Ficha Inicial, 12 de integración con PostgreSQL desechable, el chequeo de tipos y ambas compilaciones.

## Parentesco de la persona enlace — 2026-12-29

La migración 063 carga «Madre» e «Hija/o» en el catálogo general. La integración con PostgreSQL desechable verificó que ambas opciones aparecen en el catálogo y que cada una se guarda y se recupera al reabrir Residencia. Se comprobó que al cambiar de «Otro» a una opción del catálogo se limpia el detalle anterior. La prueba de interfaz verificó la selección de ambos valores y la casilla «Otro» con su campo de detalle. Pasaron 12 pruebas de integración, 21 de interfaz, el inventario y el chequeo de tipos. Queda aplicar la migración en QA.

## Alta con origen extranjero y acompañamiento opcional — 2026-12-29

- El alta admite pasaporte y origen extranjero. Si el país de origen es distinto de Guatemala, el frontend muestra «N/A» y omite departamento y municipio. Para Guatemala sigue solicitando ambos. El selector de Sexo muestra «Otro» dentro de sus opciones.
- Por el 400 `SOL-98d3c0d7-bade-404a-bcd1-c1c7edc83f0a` en `identificacion.parentescoAcompanante`, el formulario deja vacíos y oculta esos datos si no se marca la casilla de acompañante. La API admite el guardado sin acompañante y permite retirarlo del borrador. La migración 062 conserva la auditoría y excluye la fila vacía de las validaciones de acompañamiento al confirmar y de los avisos de DPI. Queda pendiente aplicar la migración en QA.
- En QA, `GET /api/v1/catalogos/parentescos` devolvió 200 con una sola opción, «Otro» (`SOL-95fa2916-4174-4ec6-9198-9e199dafb347`). El selector anterior la presentaba como casilla, por lo que el combo quedaba vacío. El usuario confirmó conservar «Otro» como casilla y usar el catálogo general en el combo. La prueba de interfaz verifica la selección de un valor del catálogo y el detalle de «Otro». La migración 063 incorpora las opciones iniciales aprobadas «Madre» e «Hija/o». El catálogo independiente `parentescos-acompanante` devolvió nueve opciones (`SOL-632607b9-b03f-42c6-a967-52ea4d074d05`). La sesión del ensayo se revirtió.
- Pasaron 33 pruebas de frontend de Admisión, 42 de backend, el inventario, ambas compilaciones y 11 pruebas de integración con PostgreSQL desechable. Se verificó el alta con pasaporte extranjero, la lectura del país emisor y del país de origen sin departamento ni municipio, y la confirmación después de retirar al acompañante. La relación de persona enlace con detalle «Otro» también se comprobó en la integración.

## FI-04 · Confirmación completa desde el frontend de QA — 2026-12-29

El usuario reportó que completó y confirmó correctamente una Ficha Inicial con `qa.secretaria`. El control válido queda aprobado por reporte manual. La evidencia recibida es el resultado observado en pantalla. Los tres 409 históricos conservan su causa individual pendiente de atribución.

## Medicina · 403 al cargar variantes — 2026-12-29

La captura de Red de `qa.medico` confirma que `GET /api/v1/tipos-formulario` devolvió HTTP 403 `ACCESO_DENEGADO` con el `X-Id-Solicitud` original `SOL-1bf05cb9-e9e3-492f-8457-f660b3e3f67a`. La pantalla mostró «No fue posible cargar las variantes de Medicina». La reproducción mediante Newman y la API local conectada a QA obtuvo el mismo 403. El controlador carece de una política explícita para esa ruta y el guard aplica la denegación por defecto. La política pendiente se sigue en D-32.

| Operación con `qa.medico` | HTTP | `X-Id-Solicitud` | Resultado |
| --- | --- | --- | --- |
| Catálogo de variantes | 403 | `SOL-ac71ad22-4afe-4aa7-bdae-59f7d8aa0ded` | Rechazo reproducido. |
| Listado desde `SYN-FI-001` | 200 | `SOL-92cdfac3-fca8-4415-b936-386cd4c325a6` | La respuesta contiene seis registros de Medicina. |
| Detalle de una ficha de Medicina de `SYN-FI-001` | 200 | `SOL-a6113d3b-b278-4528-85ca-b4827e61c040` | La ficha abre. |
| Listado desde `SYN-FI-002` | 200 | `SOL-74516642-ea0e-406e-aef9-84e49215e75c` | Cero registros de Medicina en la respuesta. |

Pasaron 14 pruebas del frontend de Medicina, incluida la consulta del historial cuando falla el catálogo. La creación de una ficha médica nueva sigue bloqueada por D-32. Se revirtió la sesión de prueba. Si el expediente del reporte no lista fichas que deberían estar al alcance de la cuenta, queda comparar la solicitud de su historial con el estado, la derivación y la asignación del caso.

## Accesos de Ficha Inicial desde expediente y bandeja — 2026-12-29

- **FI-02 · Continuar borrador desde el expediente.** La persona que probó reportó que el expediente carecía del botón «Continuar ficha inicial», mientras que la pestaña Borradores permitió continuar el mismo borrador. El perfil solo muestra el enlace si recibe el ID de la ficha, la sesión permite entrar al asistente y la consulta `GET /api/v1/fichas-iniciales/:id` termina con éxito. La reproducción de abajo identifica en qué punto se omite el dato.
- **Bandeja Fichas confirmadas con `qa.medico`.** El menú permitió entrar. `GET /api/v1/fichas-iniciales?estado=CONFIRMADA&limite=20` devolvió HTTP 403 con `SOL-b70382df-cd8e-4b99-9622-ff624618f103`. El frontend mostraba las tres entradas de Admisión con la capacidad `crear:ficha_inicial`. La API aplica además la regla de D-02 que reserva esta bandeja de Fichas Iniciales firmadas a Secretaría. El 403 coincide con esa regla. El historial de fichas médicas es un flujo distinto.

La versión probada en el ensayo inicial exigía el rol de Secretaría y la capacidad `crear:ficha_inicial` para la bandeja de confirmadas. D-02 se actualizó después para permitir que cada cuenta con esa capacidad consulte las Fichas Iniciales que ella misma firmó.

En una API local conectada a `nuevos_horizontes_qa`, se creó un borrador ficticio como `qa.secretaria`. Newman comparó estos recorridos y se verificó la reversión de la ficha y las dos sesiones de prueba.

| Operación | HTTP | `X-Id-Solicitud` | Resultado |
| --- | --- | --- | --- |
| Bandeja Borradores de Secretaría | 200 | `SOL-39359f5c-420f-4ba2-8ceb-1d7e8ac29bbe` | Incluye el borrador propio. |
| Perfil del mismo expediente | 200 | `SOL-e6faf6c4-3010-47a8-880e-9107a91a6940` | Expediente activo. El perfil básico omite `fichaInicial`. |
| Detalle del borrador desde Borradores | 200 | `SOL-77c7558e-5aa7-4567-89f9-cb80b460a735` | Abre la ficha en estado `BORRADOR` y pertenece al mismo expediente. |
| Fichas confirmadas con Secretaría | 200 | `SOL-4a80b2e6-4e30-4e5a-9b03-3255ef5c2451` | La API permite consultar la bandeja. |
| Fichas confirmadas con Médico | 403 | `SOL-21d64247-6326-4368-9eeb-2a3f172bc251` | `ACCESO_DENEGADO` al consultar directamente la API. |

La falta del campo `fichaInicial` dejaba al frontend sin identificador para pedir el detalle desde el expediente. La bandeja recibía directamente el identificador y por eso sí permitía continuar.

### Fichas Iniciales confirmadas por la propia cuenta — actualización D-02

La navegación y la ruta de confirmadas usan `crear:ficha_inicial`, incluida la cuenta de Médico. La API verifica la firma de confirmación y el expediente activo en listado y detalle. El acceso al borrador continúa sujeto a la autoría. Pasaron 7 pruebas de navegación, 17 dirigidas de backend, 9 de integración con PostgreSQL desechable, el chequeo de tipos y las compilaciones de API y frontend.

Con Newman y la API local conectada a `nuevos_horizontes_qa`, Médico y Secretaría confirmaron cada uno una ficha ficticia. La bandeja de cada cuenta incluyó su ficha firmada. Cada detalle propio devolvió 200 y cada intento de abrir el detalle de la otra cuenta devolvió 404. Se verificó que ambas fichas y ambas sesiones quedaron revertidas.

| Cuenta | Confirmación · 201 | Listado propio · 200 | Detalle propio · 200 | Detalle ajeno · 404 |
| --- | --- | --- | --- | --- |
| `qa.secretaria` | `SOL-1287b065-65ba-4e6e-a604-c71216c5553e` | `SOL-fbbd7ed7-6f22-443f-9fbb-80371f74b87c` | `SOL-24740f2e-6096-4969-a335-a09365704bbd` | `SOL-2a0f2352-002b-4160-8b94-54b76c98363a` |
| `qa.medico` | `SOL-ba7dcfb0-3178-40e7-8964-8619251a48d2` | `SOL-a18a412f-dcc6-4064-801c-14facca74dba` | `SOL-f1cfa50d-c5cb-4253-a7ba-c0fb27a97dd8` | `SOL-43c43ffb-a5a0-4dc2-bcab-253dee199d45` |

### FI-02 · Continuar la Ficha Inicial desde el expediente — 2026-12-29

La tarjeta consulta `GET /api/v1/beneficiarias/:id/ficha-inicial/resumen`. La API exige `crear:ficha_inicial` y devuelve el resumen del borrador propio o de la ficha firmada por la cuenta en un expediente activo. La tarjeta usa ese ID para abrir el asistente. El acceso a un expediente compartido por sí mismo no concede acceso al borrador. Pasaron 34 pruebas de frontend, 30 de Ficha Inicial, 10 de integración con PostgreSQL desechable, el chequeo de tipos y ambas compilaciones.

Newman verificó el cambio con la API local conectada a `nuevos_horizontes_qa`. `qa.secretaria` creó el borrador ficticio. El perfil y Borradores identificaron la misma ficha mediante la nueva consulta. `qa.medico`, que cuenta con capacidad de captura, accedió al perfil compartido pero recibió un resumen vacío para esa ficha. Después del intento de edición ajeno, la autora guardó con la versión original y recuperó el cambio desde el ID devuelto al expediente. El borrador y ambas sesiones se revirtieron y se comprobó su ausencia.

| Cuenta y operación | HTTP | `X-Id-Solicitud` |
| --- | --- | --- |
| Secretaría · listado de Borradores | 200 | `SOL-7ef1437a-3d36-4902-98da-e2c906555c6c` |
| Secretaría · perfil compartido | 200 | `SOL-1bb0aa05-534a-49a7-aa8a-7fa6f346b085` |
| Secretaría · resumen de la ficha del mismo expediente | 200 | `SOL-e4c4026e-e0d3-4158-b95e-438835bdee2e` |
| Secretaría · apertura de la ficha | 200 | `SOL-a48381dd-815e-471b-b2d0-8afb90086e5c` |
| Secretaría · guardado de Residencia | 200 | `SOL-16751500-c0e9-46cd-9fa8-fa8ea0944e1c` |
| Secretaría · reapertura desde el ID del resumen | 200 | `SOL-f43a19fc-8e7d-4df4-81d2-501f0087adfd` |
| Médico · perfil compartido | 200 | `SOL-c891ca64-9ad4-4715-bb86-c930f3135e3d` |
| Médico · resumen de ficha con `data: null` | 200 | `SOL-1b12633e-201c-4d64-a70c-0efd42d13c72` |
| Médico · lectura directa del borrador ajeno | 404 | `SOL-6c94afe0-569d-4851-98c4-78de0232c778` |
| Médico · intento de edición directa | 403 | `SOL-3b1b8bcd-cee7-48ef-b166-14524d429a1f` |

## Selecciones múltiples y validación de Referencias — 2026-12-29

- `qa.secretaria` reportó el 400 `DATOS_INVALIDOS` de Referencias con `SOL-36fea67a-5fb6-4c2e-a59a-6772fd775e46`. La respuesta JSON aportada lleva `SOL-5ff0d0a5-d6fe-4cf7-b014-3b9f0db86669`. El cuerpo aportado contiene `referencias.origen: "Otros juzgados"`, `referenciasInternas: ["Área Social"]` y `apoyo-recibido.externas: ["ASCAN"]`. La comparación exacta de nombres rechazaba la minúscula de «juzgados». El formulario ahora usa «Otros Juzgados» y la API también acepta la etiqueta enviada por el cliente anterior. Si queda «Seleccionar» como único valor del origen, se pide elegir una opción y se identifica el campo.
- La prueba con PostgreSQL desechable guardó y reabrió el detalle de «Otro» en Motivo de consulta, varios tipos de violencia y medios de agresión, orígenes múltiples, referencias internas y externas de apoyo previo, y sus detalles de «Otro» cuando corresponden. Recuperó «Otros Juzgados» y «ASCAN» en el mismo guardado. El control de ficha completa confirmó la ficha. La prueba de React verificó también la opción externa «Ninguna» y el aviso del selector vacío.
- Pasaron 31 pruebas de frontend de Admisión, 41 de Ficha Inicial y Reportes, 9 del ensayo de integración de Admisión con el esquema completo y 5 del inventario de migraciones. Pasaron el chequeo de tipos y las compilaciones de frontend y API. La migración 061 se probó en PostgreSQL desechable. Su aplicación en Neon y la repetición desde el frontend desplegado quedan pendientes en el [plan de arreglos](PLANES_TECNICOS.md#4-estado-de-incidentes-y-flujos-pendientes--2026-12-30).

## Captura de Identificación, Salud y bandeja de borradores — 2026-12-29

- Los teléfonos de Ficha Inicial solo admiten ocho dígitos al escribir o pegar. Son opcionales y se valida la longitud de los valores enviados. Los DPI/CUI conservan su formato de trece dígitos.
- Salud exige responder gestación o lactancia, enfermedad permanente y discapacidad. Se comprobó que «No» y «Ninguna» se recuperan al reabrir, y que confirmar sin responder discapacidad devuelve el campo que falta.
- La bandeja de borradores identifica a la beneficiaria. En Familia, «Sin documento» retira el número de la fotografía de la persona agresora y la selección se conserva al reabrir. Los tres selectores de relación o parentesco usan los catálogos vigentes y permiten guardar el detalle de «Otro».
- Pasaron 31 pruebas de frontend de Admisión, 19 de servicio, 8 con PostgreSQL desechable y 5 de inventario de migraciones. Pasaron las compilaciones, el chequeo de tipos y `git diff --check`. La migración 060 se probó en la base desechable. El 2026-12-29, el usuario reportó que la aplicó en Neon, base `nuevos_horizontes_qa`, sin errores. Queda pendiente la verificación funcional en QA.

## DPI/CUI duplicado y parentesco de acompañante en Admisión — 2026-12-28

- QA reportó un rechazo esperado al intentar un alta con un DPI/CUI ya registrado (`SOL-8aa87c46-1513-4646-a68a-13694be2013e`). El mensaje anterior omitía el nombre del campo. Se ajustó el HTTP 409 `REGISTRO_DUPLICADO` de alta para identificar el DPI/CUI y devolver `errores[].campo: "cui"`. La prueba dirigida comprueba el código, el texto y el campo.
- En Identificación se reportó «El parentesco del acompañante no existe» (`SOL-81183c33-653c-4a08-b6f2-64c61eb817fb`). El formulario admite texto libre, pero la API compara el nombre exacto con `new_horizons.parentesco_acompanante`, creado en la migración 042. El error ahora señala `identificacion.parentescoAcompanante`. El texto exacto enviado en esa solicitud queda pendiente de capturar. Se planificó sustituir el texto libre por un selector del catálogo de acompañantes.
- Pasaron 19 pruebas dirigidas de Beneficiarias y Ficha Inicial. Las correcciones de mensajes requieren verificación en QA.

## Arreglos locales de Ficha Inicial — 2026-12-28

- Se retiró «Lugar de nacimiento» de Identificación y se omite ese dato si existe en borradores antiguos. El paso muestra en solo lectura el origen y el país de nacionalidad capturados al iniciar.
- Los selectores de estado civil, etnia, ocupación y escolaridad usan las opciones de catálogo por ID y sincronizan etiqueta e ID al guardar.
- Quedaron incluidos los ajustes de encabezado, límite del DPI/CUI en búsqueda, país emisor y fecha por defecto, además de la migración 059 para aceptar municipios de origen de cualquier departamento guatemalteco, manteniendo la validación de jerarquía.
- `./frontend/node_modules/.bin/vitest run --config frontend/vite.config.ts frontend/src/modules/admission/config/admission-pages.test.ts frontend/src/modules/admission/pages/AdmissionWizardPage.test.tsx frontend/src/modules/admission/pages/StartAdmissionPage.test.tsx`: correcto, 29 pruebas aprobadas.
- `./frontend/node_modules/.bin/tsc -p frontend/tsconfig.json --noEmit`: correcto.
- `./frontend/node_modules/.bin/vite build --config frontend/vite.config.ts`: correcto.
- `./node_modules/.bin/nest build`: correcto.
- `node scripts/verificar-migraciones.cjs && node --test test/migraciones-inventario.unit.cjs`: correcto, inventario válido (57 migraciones) y 5 pruebas aprobadas; la base de datos figura `NO_VERIFICADO`.
- `node --test test/admision-consolidada.integration.cjs`: correcto, 7 pruebas aprobadas con PostgreSQL desechable local, incluidos Pasaco/Jutiapa, el rechazo de municipio en otro departamento y la lectura posterior de geografía.
- `git diff --check`: correcto.
- El usuario reportó que aplicó la migración 059 en Neon, base `nuevos_horizontes_qa`, el 2026-12-28 a las 21:30 `America/Guatemala`, sin errores, y que la verificación posterior quedó comprobada. No detalló los objetos ni los casos revisados; el asistente no verificó independientemente la base. El asistente no ejecutó pruebas ni escrituras en QA; no reaplicar la migración.

## 400 de Identificación por «Lugar de nacimiento» — 2026-12-28

- La cuenta `qa.secretaria` aportó el cuerpo y la respuesta de `SOL-c0bec56b-3847-4526-8675-d8a88a2daf00`. El guardado devolvió HTTP 400 `DATOS_INVALIDOS` y señaló `identificacion.lugarNacimiento`. El asistente ofrece el campo «Lugar de nacimiento», pero el contrato vigente de Identificación carece de ese campo. El alta captura país, departamento y municipio de origen, además del país de nacionalidad.
- Newman reprodujo el mismo error y campo en un borrador ficticio, con la API local conectada a PostgreSQL de QA (`SOL-8a60f4d6-88a8-42af-9751-cad56692c9fd`). Al omitir solo `lugarNacimiento`, el guardado devolvió 200 (`SOL-7ffc9baa-9810-44b9-8a48-5f07febb6300)). La consulta posterior recuperó el país de nacionalidad y la nacionalidad declarada (`SOL-256688ed-8b2d-4de8-a8ac-2ceaa1988311)). La primera solicitud conservó la versión. Se cerró la sesión y se revirtió el borrador ficticio.
- La visibilidad de los campos de acompañamiento se sigue en D-34. El valor vacío de «Sin acompañante o pendiente» se omite al enviar el alta, por lo que el paso siguiente carece de una declaración de ausencia que pueda aplicar con certeza.

## 400 al cambiar Estado civil a «Divorciada» — 2026-12-28

- QA reportó `SOL-d489fa12-ceb6-4553-be17-61c55744049c` en Datos y salud. La respuesta devolvió HTTP 400 `DATOS_INVALIDOS` en `datos-generales.estadoCivilDeclarado`. La captura muestra «Divorciada» seleccionada. El catálogo de QA devuelve «Soltera» con ID `5` y «Divorciada» con ID `1`. El borrador sintético `SYN-FI-003` aún tenía «Soltera» al consultarlo en modo de lectura.
- El asistente carga la etiqueta y el ID guardados. Al cambiar la etiqueta conserva el ID anterior y envía ambos en el guardado. Newman reprodujo el mismo campo y mensaje enviando «Divorciada» con el ID `5` en otra ficha ficticia (`SOL-0ce8fe37-fe8b-46b9-b4d3-154f17df926c`). El envío de «Divorciada» como única representación del estado civil devolvió 200 (`SOL-389d3255-d9cb-431f-9cfb-77d5be083d21`). La reapertura devolvió la etiqueta correcta y el ID `1` (`SOL-e12056d0-131b-4a19-bc9d-ed653bc83682`).
- La comprobación usó la API local conectada a PostgreSQL de QA. El rechazo conservó la versión y el ensayo se revirtió. El cuerpo de la solicitud original `SOL-d489fa12-ceb6-4553-be17-61c55744049c` confirmó que el frontend envió `estadoCivilDeclarado: "Divorciada"` con `estadoCivilId: "5"`, el identificador de «Soltera». Los 400 históricos siguen pendientes de atribución individual.

## Cierre de sesión durante la captura y demora al guardar Residencia — 2026-12-28

- **Recuperación tras cierre manual — 2026-12-29.** La persona que probó continuó un borrador, cerró sesión y volvió a ingresar. El asistente regresó al mismo paso con la información correcta. Resultado satisfactorio reportado desde el frontend de QA. Queda por comprobar qué sucede al vencer la sesión automáticamente.
- **Sesión de Secretaría.** La persona que probó reportó que la sesión se cerró cerca de las 18:44 de Guatemala mientras trabajaba en un borrador, después de guardar Residencia. La pestaña Red estaba abierta y la captura disponible no muestra un 401. Una consulta de solo lectura a PostgreSQL de QA encontró un inicio de sesión de `qa.secretaria` a las 18:28:59, sin revocación registrada. En la versión probada, el token de acceso de 15 minutos vencía aproximadamente a las 18:43:59. El frontend aplica un temporizador local al vencimiento y no usa renovación automática en este flujo. La coincidencia respalda el vencimiento local como explicación. Falta verificar el aviso que mostró la pantalla y qué datos se recuperan al volver a entrar. D-02 confirma ahora el límite de 24 horas; queda validarlo en QA.
- **Demora al avanzar.** El frontend espera el guardado y la lectura posterior antes de mostrar el paso siguiente. Los tiempos visibles de ambas solicitudes suman 8,99 s. La espera de respuesta del navegador incluye la comunicación con el servidor y el procesamiento hasta el primer byte.

| Operación e identificador | HTTP | Total en navegador | Espera de respuesta | Sesión | Permisos | PostgreSQL | Lógica de ficha |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Guardar Residencia · `SOL-bbf95dd5-8443-4b6e-a48e-009bed84f34d` | 200 | 5,40 s | 5,40 s | Sin medición | Sin medición | Sin medición | Sin medición |
| Leer la ficha tras guardar · `SOL-281dbbb1-45de-4b92-b338-fb731d95ff12` | 200 | 3,59 s | 3,58 s | Sin medición | Sin medición | Sin medición | Sin medición |

- **Correlación revisada el 2026-12-29.** La búsqueda de ambos IDs en archivos de registro accesibles y en el registro del sistema no encontró trazas con tiempos internos. Las capturas tampoco muestran métricas `Server-Timing`. El código actual genera `X-Id-Solicitud` y el filtro `ErroresApi` registra excepciones. Ese registro no aporta mediciones por etapa para estas respuestas HTTP 200.
- **Comprobación posterior.** La medición instrumentada de abajo cuantifica la latencia para solicitudes nuevas. Las dos solicitudes históricas conservan su tiempo de navegador y siguen sin desglose interno.

### Q4 · Medición instrumentada de Residencia en QA — 2026-12-29

Newman envió tres pares consecutivos de guardado y lectura a una API Nest local instrumentada, conectada a Neon `nuevos_horizontes_qa`. Se usó la cuenta `qa.secretaria` y un borrador ficticio creado para el ensayo (`SOL-b7e34205-1f69-43ec-b766-3116a12a9c6a`, HTTP 201). Los seis guardados y lecturas de la tabla devolvieron HTTP 200. Cada guardado avanzó una versión y cada lectura recuperó la dirección sintética de ese intento. Una transacción exterior usó una conexión ya abierta y revirtió los cambios. Se comprobó en una consulta posterior que la ficha y la sesión de prueba quedaron ausentes.

| Intento y operación | `X-Id-Solicitud` | Total HTTP (ms) | API (ms) | Sesión (ms) | Permisos (ms) | Servicio de ficha (ms) | Espera PostgreSQL desde la API (ms) | Operaciones SQL |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 · Guardado | `SOL-4ffb4684-7279-4e57-8714-b2b760f224c8` | 2065 | 2061,30 | 464,38 | 91,21 | 1500,93 | 2041,22 | 22 |
| 1 · Lectura | `SOL-0274d7b2-4117-45f8-a875-d7647d9934ac` | 2791 | 2786,92 | 461,71 | 91,46 | 2231,61 | 2767,04 | 29 |
| 2 · Guardado | `SOL-168ceb9d-8d3a-4b01-a00d-53d013950318` | 1870 | 1863,45 | 476,64 | 92,07 | 1291,93 | 1852,91 | 20 |
| 2 · Lectura | `SOL-a2a53f9f-7417-4daf-81fd-0590fe18e5c7` | 2688 | 2684,47 | 461,82 | 92,88 | 2128,48 | 2672,55 | 29 |
| 3 · Guardado | `SOL-32500956-d7f1-402e-8a15-470190b6690a` | 1851 | 1847,01 | 460,14 | 91,75 | 1292,78 | 1839,37 | 20 |
| 3 · Lectura | `SOL-fce9ca56-71b8-472b-9caa-557beb51b6ed` | 2688 | 2684,59 | 465,76 | 91,93 | 2125,03 | 2672,32 | 29 |

- **Distribución.** En cada solicitud el guard de sesión hizo cinco consultas y consumió 460,14–476,64 ms. El guard de permisos hizo una y consumió 91,21–92,88 ms. Juntos ocuparon 551,89–568,71 ms por solicitud. El servicio de guardado hizo 14–16 operaciones SQL y la lectura posterior de la ficha completa hizo 23. La espera de PostgreSQL dentro del servicio fue de 1287,83–1489,87 ms al guardar y 2117,32–2215,80 ms al leer.
- **Interpretación.** Aproximadamente el 99 % del tiempo de la API transcurrió esperando operaciones de PostgreSQL en este ensayo. La medición incluye el viaje de red y la espera en el cliente PostgreSQL. Mide intervalos superpuestos una sola vez y ya está incluida en sesión, permisos y servicio de ficha. Queda sin medir cuánto de esa espera corresponde a ejecución dentro de Neon, red o cola del cliente. La conexión dedicada y los puntos de guardado de la transacción de prueba también limitan la comparación con las solicitudes históricas. El mayor tramo medido fue la lectura completa de la ficha después de guardar.

### Límite de sesión actualizado a 24 horas — 2026-12-28

- El incidente anterior corresponde a la versión que emitía tokens de acceso de 15 minutos y registraba sesiones de ocho horas. D-02 confirma ahora un vencimiento absoluto de 24 horas desde el inicio de sesión para el JWT y la sesión persistida; renovar el token no extiende el límite.
- La API no detecta inactividad. El cambio reduce cierres por el vencimiento corto, pero una sesión seguirá habilitada hasta cumplir 24 horas o ser revocada. El frontend no utiliza el refresh token, por lo que deberá iniciar sesión otra vez al vencer el acceso.
- El cambio aplica a nuevos inicios de sesión tras el despliegue; no extiende tokens ni filas de sesión existentes.
- Validación local: `./node_modules/.bin/jest --config jest.config.cjs src/modules/seguridad/testing/login-limitador.spec.ts src/modules/seguridad/testing/login-http-limitador.spec.ts src/modules/seguridad/testing/refresh-token-integracion.spec.ts --runInBand` pasó con 8 pruebas aprobadas y la suite de renovación PostgreSQL omitida (no se habilitó la integración). `./node_modules/.bin/nest build` pasó. El chequeo contra QA desplegado sigue pendiente; no se ejecutaron escrituras en ese ambiente.

## Alta de Ficha Inicial con origen en Pasaco, Jutiapa — 2026-12-28

- Secretaría reportó el conflicto al crear una ficha con origen Guatemala, Jutiapa, Pasaco. La captura y el log de Nest correlacionan `SOL-18a5e854-6b1e-4442-8645-b7f4f208af36` con `POST /api/v1/fichas-iniciales` y HTTP 409 `RELACION_INCOMPATIBLE` a las 18:33:39 de Guatemala. El log compartido registra el error público.
- Newman repitió el alta con `qa.secretaria`, datos ficticios y la API local conectada a PostgreSQL de QA. Se verificó que Pasaco pertenece a Jutiapa en el catálogo. La API devolvió 409 `RELACION_INCOMPATIBLE` sin señalar el campo (`SOL-af71c5a3-f599-4362-82a0-b56698f4d9bd`). Antes de la traducción, PostgreSQL devolvió `23514` en `new_horizons.validar_municipio_origen()` para esa solicitud.
- Al cambiar únicamente el departamento y municipio de origen a Quetzaltenango, la misma prueba devolvió HTTP 201 y creó un borrador (`SOL-a108fc50-e944-4d9c-807a-0283fe9cb0d3`). La sesión de prueba se cerró y se verificó la reversión de los datos ficticios. El caso se suma a las reproducciones de Santa Rosa y Petén. D-34 confirmó admitir municipios de origen de cualquier departamento de Guatemala. La corrección está implementada y validada localmente; su aplicación y verificación en QA siguen pendientes.

## Listado infantil desde el frontend conectado a QA — 2026-12-28

Se inició sesión y se abrieron los dos expedientes sintéticos en Firefox, con el frontend compilado localmente y la API local conectada a PostgreSQL de QA. Se comprobó el contenido renderizado de «Hijas e hijos vinculados» y se registró la cabecera `X-Id-Solicitud` de cada consulta `GET /api/v1/beneficiarias/:id/hijos` generada por la pantalla.

| Hora de Guatemala | Cuenta | Expediente | Resultado en pantalla | HTTP | Identificador de solicitud |
| --- | --- | --- | --- | --- | --- |
| 18:23:05 | `qa.medico` | `SYN-FI-001` | 3 filas | 200 | `SOL-faa79a17-c7ac-44f7-90bb-3fb1ce8a88e2` |
| 18:23:09 | `qa.medico` | `SYN-FI-002` | «No hay hijas o hijos registrados en este expediente.» | 200 | `SOL-79f2da5e-1e20-46c0-a2fd-c558eb67659b` |
| 18:23:17 | `qa.psicologo` | `SYN-FI-001` | 3 filas | 200 | `SOL-836cfa46-0774-4df1-a8dc-8afd86f90e86` |
| 18:23:21 | `qa.psicologo` | `SYN-FI-002` | «No hay hijas o hijos registrados en este expediente.» | 200 | `SOL-69c5a2ac-0859-4649-b2ad-d1f2d5d4c1bb` |

En SYN-FI-002 la consulta de alcance filtró el registro activo porque faltaban la derivación y la asignación para ambas cuentas. Se cerraron ambas sesiones. La ejecución consultó los expedientes existentes sin modificarlos.

## Listado de hijas e hijos para Medicina y Psicología en QA — 2026-12-28

Newman consultó el listado `GET /api/v1/beneficiarias/:id/hijos` en la API local conectada a PostgreSQL de QA. `SYN-FI-001` es el expediente ficticio de la semilla B.1 con una ficha inicial confirmada. Para cada cuenta se verificó el permiso efectivo, la derivación interna a su área, la asignación vigente al profesional y que el expediente y el registro infantil estuvieran activos.

| Hora de Guatemala | Cuenta | Caso | HTTP y resultado | Identificador de solicitud |
| --- | --- | --- | --- | --- |
| 18:20:03 | `qa.medico` | SYN-FI-001, con derivación y asignación vigente | 200 · 3 registros | `SOL-c2d428cb-c2b2-4fac-a8e0-af669c2a780b` |
| 18:20:04 | `qa.medico` | SYN-FI-002, control de expediente de la semilla | 200 · lista vacía · 1 registros infantiles activos en la base | `SOL-e46a1f4a-95e1-43a9-b1e8-4bc483ed5492` |
| 18:20:07 | `qa.psicologo` | SYN-FI-001, con derivación y asignación vigente | 200 · 3 registros | `SOL-24c0f720-ba7e-4f36-a856-4b7566090e91` |
| 18:20:08 | `qa.psicologo` | SYN-FI-002, control de expediente de la semilla | 200 · lista vacía · 1 registros infantiles activos en la base | `SOL-39b7e9c3-9c9a-49f7-a1e8-95976eec3f0b` |
| 18:17:18 | `qa.medico` | Expediente temporal con asignación vigente y sin derivación | 200 · lista vacía | `SOL-48a2d83c-8e75-4d0b-b396-6c0b13378185` |

Las dos cuentas informaron `consultar:datos_infantiles` en la consulta de capacidades (`SOL-edaf7940-374a-4472-af98-b28836e6df7b`, `SOL-cfbd433b-d266-4644-8627-198840d1a999`). En el control de Medicina, una asignación vigente y un registro activo fueron insuficientes en ausencia de una derivación interna. PostgreSQL rechazó registrar la derivación del expediente temporal porque su Ficha Inicial aún era un borrador (`23514`, `validar_ingreso_atencion()`). Ese expediente temporal se revirtió. El recorrido positivo consultó el expediente confirmado de la semilla sin modificarlo. Se cerraron ambas sesiones.

## Acceso al historial de Medicina y Psicología infantil desde el expediente — 2026-12-28

- Los enlaces a Medicina y Psicología infantil se muestran junto a los accesos de área del expediente. La tabla «Hijas e hijos vinculados» conserva su requisito `consultar:datos_infantiles`.
- Con `consultar:fichas_area` y sin `consultar:datos_infantiles`, las pruebas de interfaz verificaron los enlaces y la apertura de una ficha infantil confirmada en ambas áreas. Las páginas de historial consultaron las fichas del expediente sin solicitar el listado general de niñez ni el catálogo de captura.
- Pasaron 25 pruebas dirigidas de frontend, el chequeo de tipos y la compilación. En PostgreSQL 16 desechable pasaron las 6 pruebas de Admisión, incluida la verificación de que Coordinación solo recibe y abre las fichas confirmadas de su área conforme a D-24. Queda pendiente verificar el cambio en el frontend desplegado.

## Opción «Ninguna» en Referencia externa — 2026-12-28

El asistente envía `apoyo-recibido.externas: []` al elegir «Ninguna». Recupera esa etiqueta mediante `sinReferenciaExterna`, incluida en la consulta de la ficha. La prueba de interfaz parte de CAIMUS, selecciona «Ninguna», comprueba la lista vacía enviada y reabre con «Ninguna» guardada. Pasaron las 25 pruebas de Admisión, el chequeo de tipos y las compilaciones de API y frontend.

Newman probó la API local recompilada contra PostgreSQL de QA con una ficha ficticia. El resultado de la primera corrida mostró que la consulta omitía la marca persistida (`SOL-e7d63a96-2a81-4a40-bb4c-fabbbc79a64c`). El recorrido final comprobó el valor devuelto después de guardar.

| Hora de Guatemala | Operación | Resultado | Identificador de solicitud |
| --- | --- | --- | --- |
| 18:02:49 | Guardar CAIMUS | 200 · se guardó `["CAIMUS"]` | `SOL-a79fc18b-4e48-4483-8765-45e7cd8a7481` |
| 18:02:52 | Comprobar CAIMUS | 200 · devolvió `["CAIMUS"]` y `sinReferenciaExterna: false` | `SOL-51fa3126-1a33-4db7-aad3-af58a2ca1ad8` |
| 18:02:55 | Guardar Ninguna | 200 · se guardó `[]` | `SOL-33e31373-4038-48e0-8743-2a90e0cf5f2b` |
| 18:02:59 | Reabrir borrador | 200 · devolvió `[]` y `sinReferenciaExterna: true` | `SOL-92724318-3b05-4df4-8939-104eff3b1da2` |

CAIMUS quedó inactiva en el historial y la ficha quedó sin referencias externas activas. La referencia interna se conservó. El cierre de sesión devolvió 200 (`SOL-6cb9e3ec-b8d9-4cd3-b23e-5ffc1509a86f`) y se comprobó la reversión de la ficha ficticia. El despliegue de la corrección queda pendiente.

## Guardado de referencias internas con los valores del catálogo de QA — 2026-12-28

El asistente muestra «Psicología» y «Trabajo Social» y envía `Área Psicológica` y `Área Social` en `referencias.referenciasInternas`. Las pruebas de React comprueban la selección, el valor enviado y la etiqueta al recuperar el valor del catálogo. La suite de frontend registró 341 pruebas aprobadas y 3 omitidas, con las 24 pruebas de Admisión aprobadas. El chequeo de tipos y la compilación también pasaron.

Newman usó las opciones del frontend corregido para ejecutar `PATCH /api/v1/fichas-iniciales/:id/paginas/referencias` contra la API local conectada a PostgreSQL de QA. Se usó una ficha ficticia de Secretaría con «Juzgado de la Niñez» como origen. Cada guardado y cada lectura posterior devolvieron 200. Se comprobó que la versión avanzó y que ambas referencias se recuperaron.

| Hora de Guatemala | Referencia interna en pantalla | Referencia externa | ID del guardado | ID de la lectura |
| --- | --- | --- | --- | --- |
| 17:54:53 | Psicología | CAIMUS | `SOL-d3441d36-f092-40f6-812b-dec9343d066f` | `SOL-3eced616-dc20-4154-8b9b-e6dedfea950c` |
| 17:55:00 | Psicología | Consulado de México | `SOL-933221a4-8ba5-40fd-a0b8-5002851a9fff` | `SOL-245a05e0-f957-4e88-bf96-504e900d46ac` |
| 17:55:06 | Psicología | Patronato del Diabético | `SOL-8e36d67d-a8b1-40f4-ac4c-baeb2344f8f4` | `SOL-d51fb9ff-90a9-435e-88cc-a42fa2008347` |
| 17:55:13 | Trabajo Social | CAIMUS | `SOL-99edff44-5414-475b-9f1a-2fa11f707e9b` | `SOL-e7d9ae45-eb33-4ee4-9415-60d394e26345` |
| 17:55:19 | Trabajo Social | Consulado de México | `SOL-af2525ea-a80a-4480-bd38-043e427f803e` | `SOL-f08e663a-91a7-4667-8961-88c67c2de68c` |
| 17:55:27 | Trabajo Social | Patronato del Diabético | `SOL-dc01a490-b2a0-439e-aa35-a02068f28437` | `SOL-957b7011-f980-4ae3-8004-5a273b496407` |

Se cerró la sesión con HTTP 200 (`SOL-f24ea249-78a7-46af-98ff-5160fe1843e6`) y se comprobó la reversión de la ficha ficticia. La corrección está en el árbol de trabajo y queda pendiente su despliegue.

## Catálogos y guardado HTTP de Ficha Inicial con PostgreSQL de QA — 2026-12-28

Newman ejecutó 27 solicitudes de verificación con la cuenta de Secretaría en la API local del árbol de trabajo sobre `6795b99`, conectada a `nuevos_horizontes_qa`. Se creó una ficha ficticia en una transacción reversible. Los identificadores corresponden a esta ejecución de la API local.

### Consultas de catálogo

Rutas relativas a `GET /api/v1/catalogos/`.

| Hora de Guatemala | Catálogo | HTTP y resultado | Identificador de solicitud |
| --- | --- | --- | --- |
| 17:47:37 | `tipos-acompanante` | 404 `REGISTRO_NO_ENCONTRADO` · parámetro de ruta `tipo=tipos-acompanante` | `SOL-16836c39-93ab-4c9c-8878-9c5f6866ffc0` |
| 17:47:38 | `paises` | 200 · 193 opciones, incluye «Guatemala» | `SOL-0015f447-f2fb-4732-bb8d-16785595ac62` |
| 17:47:39 | `departamentos?paisId=1` | 200 · 22 opciones, incluye «Quetzaltenango» | `SOL-5c9a6ea8-08c0-42e9-844e-11b07559e027` |
| 17:47:40 | `municipios?departamentoId=22` | 200 · 24 opciones, incluye «Quetzaltenango» | `SOL-8d75e846-4050-42f8-bcf4-88f9ba71a9fa` |
| 17:47:40 | `estados-civiles` | 200 · 6 opciones, incluye «Soltera» | `SOL-56a86bb6-e0dc-411a-9855-0d73ec130bb2` |
| 17:47:41 | `etnias` | 200 · 5 opciones, incluye «Maya» | `SOL-9eda7207-54e1-4ff0-b1e6-80fe7085e739` |
| 17:47:42 | `ocupaciones` | 200 · 36 opciones, incluye «Comerciante» | `SOL-d71b8920-e378-44ee-b77d-5f7fb4d4883a` |
| 17:47:43 | `niveles-estudio` | 200 · 10 opciones, incluye «Primaria completa» | `SOL-88635f5f-2a30-4d1b-b79d-4042df40b3e6` |
| 17:47:44 | `parentescos` | 200 · 1 opciones | `SOL-3f315c03-03c9-43c2-a13c-b98daa9aa9f5` |
| 17:47:45 | `tipos-violencia` | 200 · 10 opciones | `SOL-550192b9-7f8d-4844-9310-debbdfc779bd` |
| 17:47:46 | `situaciones-riesgo` | 200 · 8 opciones | `SOL-785a5c97-8471-462e-88a1-e4672a21655f` |

«Nueva ficha» aún consulta `tipos-acompanante`. La API excluye ese identificador del listado de tipos permitidos y su contrato de alta indica omitir `tipoAcompananteId`. La migración 042 retiró ese catálogo y su columna. Esto explica que el selector quede con «Sin acompañante o pendiente». Los 404 históricos `SOL-159e0bcc-37b6-4ca4-be62-13224c834b91` y `SOL-bb72a049-69b7-44ef-8f61-bd756800b7c2` siguen sin atribución individual porque el registro conserva únicamente la ruta parametrizada.

### Guardado de Referencias y apoyo

Se usó `PATCH /api/v1/fichas-iniciales/:id/paginas/referencias` con «Juzgado de la Niñez» como origen. Cada par cambia un valor. Los 400 devolvieron «La referencia no existe en el catálogo» con `errores: []`. La columna de campo recoge el resultado de la comparación con el control.

| Hora de Guatemala | Selección interna y externa | HTTP | Campo que falla | Identificador de solicitud |
| --- | --- | --- | --- | --- |
| 17:47:48 | Psicología + CAIMUS | 400 `DATOS_INVALIDOS` | `referencias.referenciasInternas` | `SOL-5022af42-63ed-4ed1-91b3-1d9d6bc1c110` |
| 17:47:51 | Área Psicológica + CAIMUS | 200 | — | `SOL-74efbdcd-1751-4ccf-ab6d-e6aa0f208e4d` |
| 17:47:53 | Psicología + Consulado de México | 400 `DATOS_INVALIDOS` | `referencias.referenciasInternas` | `SOL-f377438f-e722-4517-8d97-28f0cd7d1935` |
| 17:47:56 | Área Psicológica + Consulado de México | 200 | — | `SOL-4a2b6194-b49c-490e-91dd-02df393b8295` |
| 17:47:58 | Psicología + Patronato del Diabético | 400 `DATOS_INVALIDOS` | `referencias.referenciasInternas` | `SOL-4d624435-8986-4bfe-87f3-cf9f0d243eff` |
| 17:48:01 | Área Psicológica + Patronato del Diabético | 200 | — | `SOL-a85c09f0-e4af-470d-b9da-097cbbfa0d3d` |
| 17:48:03 | Área Médica + Ninguna | 400 `DATOS_INVALIDOS` | `apoyo-recibido.externas` | `SOL-19e0c3d0-a91c-44b0-8a97-bba9e12733cd` |
| 17:48:06 | Área Médica sin referencia externa | 200 | — | `SOL-2eb923a6-9f01-4b4e-af60-202562f71f0b` |
| 17:48:08 | Trabajo Social sin referencia externa | 400 `DATOS_INVALIDOS` | `referencias.referenciasInternas` | `SOL-02a7c5cd-66b6-4dc6-9895-3309b959314d` |
| 17:48:11 | Área Social sin referencia externa | 200 | — | `SOL-08f02e22-3cdc-44e1-9c5a-781332454a9b` |

«Psicología» y «Trabajo Social» son valores que envía el asistente. En el catálogo de QA se aceptaron «Área Psicológica» y «Área Social», respectivamente. CAIMUS, Consulado de México y Patronato del Diabético se aceptaron al cambiar la referencia interna a «Área Psicológica». Para la referencia externa, enviar `["Ninguna"]` dio 400 y enviar `[]` dio 200. Las reglas pendientes de selección y captura siguen en D-34.

### Guardado demográfico y reapertura

Se usó `PATCH /api/v1/fichas-iniciales/:id/paginas/datos-salud`. En los cuatro controles negativos se reemplazó una sola etiqueta por un valor ficticio inexistente. La API devolvió el campo en `errores[].campo`.

| Hora de Guatemala | Caso | HTTP | Campo devuelto | Identificador de solicitud |
| --- | --- | --- | --- | --- |
| 17:48:13 | Una etiqueta fuera del catálogo | 400 `DATOS_INVALIDOS` | `datos-generales.estadoCivilDeclarado` | `SOL-660d5994-8956-4b25-aae9-118b75880060` |
| 17:48:14 | Una etiqueta fuera del catálogo | 400 `DATOS_INVALIDOS` | `datos-generales.etniaDeclarada` | `SOL-f3da27e7-4161-4f42-a36c-766be93fdea2` |
| 17:48:16 | Una etiqueta fuera del catálogo | 400 `DATOS_INVALIDOS` | `datos-generales.ocupacionDeclarada` | `SOL-2e1d9e1b-c94c-432e-8012-eef9f208f629` |
| 17:48:18 | Una etiqueta fuera del catálogo | 400 `DATOS_INVALIDOS` | `datos-generales.nivelEscolaridadDeclarado` | `SOL-aed3e73b-3e82-4fe3-bc91-69552d42c4c5` |
| 17:48:21 | Demografía: cuatro etiquetas del catálogo | 200 | — | `SOL-ff53e9c1-0f1c-4c21-8da3-f0a6557aba9c` |
| 17:48:25 | Reapertura del borrador por GET, valores recuperados | 200 | — | `SOL-91c94310-c5ed-4f1e-a226-d5901e0331d9` |

Los controles negativos dejaron intacta la versión del borrador. Al reabrir por API se recuperaron los cuatro valores demográficos, el origen «Juzgado de la Niñez», la referencia interna «Área Social» y una lista vacía de referencias externas. Los 400 históricos demográficos y el guardado de las 17:34:12 quedan pendientes de identificar por página y campo. Para atribuirlos hace falta la URL efectiva y la respuesta JSON correlacionadas con el identificador de solicitud.

El cierre de sesión devolvió 200 (`SOL-214485e2-90fb-4a90-b550-f3cc86d58b12`) y se comprobó la reversión de la ficha ficticia. Los PDF quedaron fuera del alcance.

## Confirmación HTTP de Ficha Inicial con PostgreSQL de QA — 2026-12-28

Newman ejecutó `POST /api/v1/fichas-iniciales/:id/confirmar` con la cuenta sintética de Secretaría en una API local compilada desde el árbol de trabajo sobre `6795b99`, conectada a `nuevos_horizontes_qa`. Se usó una ficha ficticia bajo una transacción reversible. Se ejecutaron también las restricciones diferidas de PostgreSQL antes de aceptar la confirmación. El destino probó la versión local de la API contra el esquema instalado en QA.

| Hora de Guatemala | Caso | HTTP y resultado | Identificador de solicitud |
| --- | --- | --- | --- |
| 17:41:39 | Residencia en Guatemala sin municipio | 409 `ESTADO_NO_PERMITIDO`, campo `residencia.municipioResidenciaId`. BORRADOR, versión 3, sin firma. | `SOL-a278e297-b49e-4d9b-90d4-ec05605dd468` |
| 17:41:42 | Origen en Quetzaltenango sin municipio | 409 `ESTADO_NO_PERMITIDO`, campo `identificacion.municipioOrigenId`. BORRADOR, versión 3, sin firma. | `SOL-390101af-5b3e-462e-9247-0ea732fc8595` |
| 17:41:45 | Identificación, datos demográficos y ubicación completos | 201, CONFIRMADA, versión 4 y firma de la cuenta autora. | `SOL-5300eaa1-12df-446a-b46f-8d421c9943ab` |

En los dos casos de municipio faltante, el log anterior a la traducción registró el SQLSTATE `23514` de `new_horizons.validar_geografia_ficha_confirmada()` para el mismo identificador HTTP. La versión y la firma permanecieron iguales tras cada rechazo. Se cerró la sesión de prueba con HTTP 200 y se verificó que el borrador y su confirmación se revirtieron.

En la primera corrida, los dos rechazos geográficos también señalaron sus campos. Residencia: `SOL-b0ccac99-427d-4011-9017-5c71b148e982`. Origen: `SOL-a4e0b07c-96c1-40e6-8e86-b194d21ffe07`. El primer control con ubicación completa devolvió 409 `SOL-1898dc62-3448-4819-80da-8e01a44c7fc7` por `23514` de `validar_foto_inicial_completa()`. Faltaba la nacionalidad declarada en el dato ficticio y se completó antes de la corrida final. Esa transacción también se revirtió. Los tres 409 históricos del grupo 4 conservan su causa individual pendiente de atribución.

## Visibilidad de accesos por capacidad — 2026-12-28

- Con capacidades de Administración general, el frontend abre Reportes y oculta Beneficiarias y las opciones de captura de Ficha Inicial. Las URL directas de Beneficiarias, nueva ficha y borradores muestran el aviso de acceso denegado sin montar la pantalla protegida. Secretaría conserva Beneficiarias y Nueva ficha.
- Se verificaron con los guards reales y PostgreSQL desechable los HTTP 403 `ACCESO_DENEGADO` de Administración ante el listado de beneficiarias, el listado de fichas iniciales y su alta directa. Los dos listados dieron 200 para la cuenta de Secretaría. No se modificaron políticas ni permisos del backend.
- También se filtraron accesos del perfil compartido, consulta de niñez y acciones de captura según las capacidades disponibles. El enlace al borrador del perfil requiere una lectura autorizada de la ficha. Las acciones de borradores clínicos consideran la autoría. El registro infantil directo se retiró del perfil porque su ruta está cerrada por la política vigente. Se conserva la captura dentro de la Ficha Inicial.
- Las capacidades generales de área no informan el alcance por expediente ni el área de cada asignación. La API conserva esos controles. Falta revalidar los diferentes alcances y los recorridos que requieren una política pendiente según D-02, D-24, D-31 y D-32, además de repetir el caso de Administración en la versión desplegada en QA.

## Aviso de sesión vencida y reapertura del borrador — 2026-12-28

- Al vencer la credencial local, el frontend abre el inicio de sesión y muestra el aviso incluso sin actividad. La detección también se aplica al leer una credencial vencida antes de una solicitud. El transporte solo invalida una sesión por 401 si la credencial usada sigue siendo la que está almacenada.
- Con el asistente, el proveedor de autenticación y el formulario de ingreso reales de React, se simuló el vencimiento al intentar actualizar un borrador. Tras volver a iniciar sesión se consultó la misma ficha con la nueva credencial y se recuperó el último valor guardado. Un 401 demorado de la credencial anterior no cerró la sesión nueva. Una prueba adicional comprobó el aviso sin nuevas solicitudes.
- Pasaron 39 pruebas dirigidas de frontend y el chequeo de tipos. Las respuestas de la API fueron simuladas. La verificación en QA queda pendiente. La duración y la renovación de credenciales se mantienen bajo D-02.

## Estado de guardado y reapertura de Ficha Inicial — 2026-12-28

- El asistente distingue los valores de captura de la copia confirmada por la API. Ante un primer guardado rechazado, el paso sigue «Pendiente». Ante una actualización rechazada, queda en «Cambios pendientes». En ambos casos el formulario conserva los valores ingresados y permite volver a intentar la operación.
- La prueba de reapertura desmontó el asistente y abrió nuevamente el borrador. Simuló la respuesta de lectura posterior al guardado y verificó el estado «Guardada» y el valor recuperado desde esa respuesta.
- Suite dirigida de React: 10 pruebas aprobadas. Chequeo de tipos del frontend aprobado. Se usaron respuestas sintéticas en Vitest. Verificación en QA pendiente.

## Confirmación de Ficha Inicial identifica el municipio faltante — 2026-12-28

- La API conserva el 409 `ESTADO_NO_PERMITIDO`. Para los dos rechazos conocidos del trigger geográfico agrega un detalle en `residencia.municipioResidenciaId` o `identificacion.municipioOrigenId`. El asistente muestra el detalle junto al identificador de solicitud. La traducción de los demás conflictos y las reglas de PostgreSQL conservan su comportamiento.
- En PostgreSQL 16 desechable, los dos casos del informe de QA devolvieron el campo y el mensaje esperados. En ambos el registro conservó estado BORRADOR, versión y firma vacía. Con la ubicación completa, la ficha se confirmó y quedó firmada por su autora.
- Compilación de API aprobada. Suite de integración de Admisión: 6 pruebas aprobadas. Suite React de Ficha Inicial: 8 pruebas aprobadas, incluidas las dos que muestran el aviso por municipio. El ensayo reprodujo los casos de QA en local. Verificación de la versión corregida en el ambiente compartido pendiente.

## Clasificación previa al plan de arreglos — 2026-12-28

Fuentes: informe del grupo 4 del 16 al 19 de diciembre, revisión por roles del 10 y 19 de diciembre, grafo de `src/` y verificaciones ya registradas. Un rechazo puede ser correcto y requerir un mensaje más claro. «Reproducir» indica que falta confirmar la causa del incidente reportado en QA. «Control» indica una prueba de regresión para un comportamiento conocido en el código, sin registrar un incidente adicional.

**Alcance de la ronda.** Mientras la carga de PDF esté indisponible, sus rechazos se clasifican como esperados y quedan fuera de la reproducción y del plan de arreglos actual. Esto aplica a todos los roles y áreas.

### Otras rutas con 409 ESTADO_NO_PERMITIDO

Rutas relativas a `/api/v1`. Las 15 operaciones se agrupan cuando comparten causa. Las condiciones de la tabla se verificaron en el código.

| Operaciones | Rechazo esperado | Mensaje que debe aclararse | Verificación en QA |
| --- | --- | --- | --- |
| `PATCH /fichas-iniciales/:id/paginas/:pagina` y `POST /fichas-iniciales/:id/descartar` | Expediente inactivo o ficha fuera de borrador. | Distinguir ambas causas y la acción intentada. | Control con borrador activo y con los dos estados rechazados. El 400 de guardado reportado sigue en su propio diagnóstico. |
| `POST /beneficiarias/:id/inactivar` y `POST /beneficiarias/:id/reactivar` | Expediente ya inactivo o activo, respectivamente. | Indicar que ya está en el estado solicitado. | Control de repetición. |
| `POST /hijos/:id/inactivar` y `POST /hijos/:id/reactivar` | Registro de hija o hijo ya inactivo o activo, respectivamente. | Indicar el estado actual. | Control de repetición. Los 403 al consultar o registrar tienen otro diagnóstico. |
| `PATCH /formularios-area/:id` | Expediente inactivo o estado distinto de borrador y confirmado. Las correcciones de fichas confirmadas tienen controles propios. | Explicar si el expediente está inactivo o qué estado impide editar. | Control con borrador y con corrección autorizada donde aplique. |
| `POST /formularios-area/:id/confirmar` y `POST /formularios-area/:id/descartar` | Expediente inactivo o formulario fuera de borrador. | Distinguir expediente inactivo de formulario fuera de borrador e identificar la operación. | Control por estado. Los rechazos de creación por coordinación se investigan aparte. |
| `GET /guarderia/beneficiarias/:beneficiariaId/fichas/:formularioId/responsables` | Expediente inactivo o ficha en estado no consultable para la cuenta. Una cuenta con gestión puede consultar el borrador y el flujo admite la ficha confirmada tras autorizar al actor. | Precisar la condición de estado que impide consultar. | Control de consulta sobre borrador y confirmada. Reproducir los problemas de Guardería reportados con la ruta exacta antes de vincularlos con responsables. |
| `POST` sobre esa ruta de responsables y `PATCH` con `/:responsableId` | Expediente inactivo o ficha fuera de borrador. | Explicar que el alta o la edición requiere un borrador en expediente activo. | Control de escritura. El listado de fichas y la hoja evolutiva se prueban aparte. |
| `PATCH /legal/referencias/:id` y `POST /legal/referencias/:id/confirmar` | Estado distinto de borrador y confirmado. En confirmación, una referencia ya confirmada usa `FORMULARIO_YA_CONFIRMADO`. | Indicar qué estado impide la operación. | Control por estado, incluido el código de confirmación repetida. |
| `POST /beneficiarias/:id/documentos/cargas` | Carga de PDF indisponible en esta ronda. El código incluye además un control para fichas de Trabajo Social sin confirmar cuando la carga está disponible y autorizada. | Fuera del plan actual. | Rechazo esperado para esta ronda. Excluido de la reproducción en QA. |

### Incidentes y propuestas del informe completo

Clasificación histórica del 2026-12-28. Consultar el cuadro actualizado del plan para el estado vigente de cada caso.

| Clasificación | Hallazgos y siguiente evidencia |
| --- | --- |
| **Reproducido y con causa** | Confirmación de Ficha Inicial: residencia en Guatemala sin municipio, con solicitud de QA correlacionada al `23514`; origen en Quetzaltenango sin municipio, verificado en el servicio contra QA. Ambos requieren orientar al campo de ubicación. Catálogos y Referencias: el selector de acompañantes consulta un catálogo retirado. Los valores «Psicología», «Trabajo Social» y «Ninguna» reproducen un 400 en los campos aislados en la verificación HTTP. Alta de Ficha Inicial fuera de Quetzaltenango: existe un choque reproducido entre la obligatoriedad del municipio en formulario/API y su rechazo en base de datos. Confirmar qué regla debe prevalecer antes del arreglo. |
| **Interfaz con causa o requisito verificable** | «Guardada» tras un rechazo y pérdida del aviso de sesión al vencer la credencial: mecanismos reproducidos de forma aislada. Revisar también asteriscos según obligatoriedad vigente, entradas DPI/CUI de 13 dígitos en búsqueda y niñez, texto técnico de Familia, formato de fecha MINGOB y el mensaje de lista vacía sin acceso. Ocultar acciones y menús no autorizados según capacidades y expediente. Revalidar la navegación corregida de Administración. |
| **Reproducir en QA: sesión y captura** | 401 durante captura, cierre de sesión y listado de confirmadas de Secretaría, más los 403 de listado registrados en la misma secuencia. Medir vigencia y recuperación del borrador. Repetir la tarjeta del borrador con autora y otra cuenta. Los 400 y 404 de catálogos se conservan como historial. El usuario confirmó que actualmente funcionan. Revisar el parentesco de la persona agresora. Los tres 409 históricos de confirmación conservan su causa individual sin confirmar. |
| **Reproducir en QA: roles y áreas** | Validar catálogo y recuperación del botón Nueva ficha de Medicina y Psicología (D-32), el menú y los flujos disponibles de Digitalización, accesos por área y las operaciones de coordinación (D-24). Separar consulta y registro de hijas e hijos en Secretaría y Medicina. Probar por separado ficha, niñez y responsables de Guardería (D-31), estancias y movimientos de Albergue, hoja evolutiva y asignaciones vigentes. Confirmar el alcance de Dirección antes de clasificar su consulta de fichas sensibles. |
| **Rechazo condicionado por la política** | Los rechazos de acceso cruzado y de operaciones fuera de capacidad, área o asignación pueden ser correctos. Contrastar cada caso con una cuenta y un expediente autorizados. Que aparezca una opción no autorizada sí es un hallazgo de interfaz. |
| **Requiere decisión institucional** | Selección múltiple de riesgos, agresores y acciones y reglas de «Otro» fuera del alcance aprobado en D-34. Siguen abiertas la captura de residencia u origen extranjero, la obligatoriedad del medio de agresión, el sexo infantil y la eventual restricción del país emisor de DPI. Verificar el bloqueo actual de residencia extranjera y registrar dónde ocurre. |

Para cada caso por reproducir, registrar rol, asignación, estado, operación, respuesta pública e ID de solicitud. Correlacionar el diagnóstico interno cuando haya traducción de una excepción. Esta clasificación no ejecutó pruebas nuevas contra QA.

La [lista actualizada de incidentes y flujos](PLANES_TECNICOS.md#4-estado-de-incidentes-y-flujos-pendientes--2026-12-30) recoge los arreglos posteriores, su verificación y los casos que aún requieren identificar la causa.

## 409 correlacionado desde el frontend conectado a QA — 2026-12-21

- **Reproducción.** Con la cuenta sintética de Secretaría, se abrió una Ficha Inicial ficticia ya preparada con residencia en Guatemala sin municipio. Se pulsó «Confirmar ficha» en el asistente React ejecutado en jsdom. El componente hizo la solicitud HTTP real a la API local instrumentada, conectada a `nuevos_horizontes_qa`. El ensayo inicia en el borrador preparado y cubre el paso de confirmación.
- **Evidencia correlacionada.** `POST /api/v1/fichas-iniciales/:id/confirmar` devolvió 409 `ESTADO_NO_PERMITIDO`. React mostró en el aviso el mismo identificador del cuerpo y la cabecera `X-Id-Solicitud`: `SOL-f408767f-4437-479c-984b-dd09305e0761`. Con ese mismo identificador, TypeORM capturó antes de la traducción el SQLSTATE `23514`, función `new_horizons.validar_geografia_ficha_confirmada()` del trigger `geografia_confirmacion`, con el mensaje «La residencia en Guatemala requiere municipio al confirmar».
- **Estado del incidente.** Causa confirmada de esta solicitud nueva. Los tres identificadores históricos de QA y el caso de origen en Quetzaltenango conservan sus evidencias previas. La prueba de integración pasó. La ficha quedó en BORRADOR y sin firma tras el rechazo. Se verificó la reversión del borrador ficticio y se cerró la API temporal.

## Confirmación de Ficha Inicial reproducida en QA — 2026-12-21

En `nuevos_horizontes_qa`, el servicio y el repositorio reales de confirmación se ejecutaron con dos fichas ficticias de autoría sintética y las secciones requeridas preparadas para aislar el control geográfico. TypeORM capturó el error original antes de que el repositorio lo tradujera. El clasificador de errores de la API devolvió el mismo 409 en los dos casos.

| Caso reproducido | Error original de PostgreSQL | Resultado público |
| --- | --- | --- |
| Residencia en Guatemala sin municipio | `23514`: «La residencia en Guatemala requiere municipio al confirmar» | 409 `ESTADO_NO_PERMITIDO` |
| Origen en Quetzaltenango sin municipio | `23514`: «El origen en Quetzaltenango requiere municipio al confirmar» | 409 `ESTADO_NO_PERMITIDO` |

Ambos errores salieron de la función `new_horizons.validar_geografia_ficha_confirmada()`, asociada al trigger activo `geografia_confirmacion`. PostgreSQL no adjuntó un nombre de restricción declarativa. Las dos fichas conservaron estado BORRADOR, la versión previa y la firma vacía. Se revirtió la transacción y se verificó que ninguna ficha del ensayo quedara persistida.

Estado del incidente: **reproducido en QA con dos causas confirmadas para datos sintéticos**. Los tres identificadores históricos siguen pendientes de atribución individual. El ensayo invocó el servicio y aplicó el clasificador del API dentro del proceso, por lo que carece de nuevos identificadores de solicitud HTTP.

## Correlación de los 409 de confirmación en QA — 2026-12-21

El informe del grupo 4 registra tres respuestas de `POST /api/v1/fichas-iniciales/:id/confirmar` del 19 de diciembre de 2026. La búsqueda por identificador en los archivos locales de registro y en el diario de usuario no encontró una traza original adicional de la API o PostgreSQL.

| Hora en Guatemala | Identificador de solicitud | Evidencia disponible |
| --- | --- | --- |
| 17:38:02 | `SOL-abe9c12a-6585-4a9e-ae45-9e331d7b6420` | 409 `ESTADO_NO_PERMITIDO` |
| 17:39:57 | `SOL-5efee074-56b9-4d47-a0ce-1a70c469e075` | 409 `ESTADO_NO_PERMITIDO` |
| 17:51:06 | `SOL-7560c3fc-26ee-4562-ac32-1696c86ff494` | 409 `ESTADO_NO_PERMITIDO` |

Estado del incidente: **reproducido en laboratorio, causa histórica de QA sin confirmar**. El repositorio reemplaza las excepciones PostgreSQL `23514` de confirmación por `STATE_CONFLICT` sin adjuntar el error original. Un estado no permitido también puede generar ese código sin que falle una restricción de PostgreSQL. Para atribuir cualquiera de las tres solicitudes a una restricción hace falta la traza previa a la traducción, con SQLSTATE y función, restricción o regla que falló. Las dos condiciones geográficas reproducidas siguen siendo causas posibles. El PATCH 400 de las 17:34:12 queda como antecedente sin vínculo demostrado con los 409.

## Reproducción de los 409 de Ficha Inicial en PostgreSQL — 2026-12-21

Ensayo sobre `6795b99`, con PostgreSQL 16 desechable, el plan limpio de migraciones y los datos sintéticos de la suite de Admisión. Se ejecutaron el DTO y los servicios y repositorios reales. El diagnóstico del error original se capturó en TypeORM antes de su traducción a un error público.

| Incidente | Resultado | Condición identificada |
| --- | --- | --- |
| Alta con municipio de origen fuera de Quetzaltenango | **Reproducido** con Santa Rosa → Santa María Ixhuatán y Petén → El Chal. Ambos devuelven 409 `RELACION_INCOMPATIBLE`. El control con municipio de Quetzaltenango creó un borrador. | `23514` del trigger `municipio_origen_institucional`, función `validar_municipio_origen()` de la migración 040. El formulario y el DTO exigen municipio de origen, pero la base lo admite únicamente en Quetzaltenango. |
| Confirmación de borrador con ubicación incompleta | **Dos condiciones reproducidas** por separado con una ficha sintética que ya tenía sus secciones requeridas: origen en Quetzaltenango sin municipio y residencia en Guatemala sin municipio. Ambas producen 409 `ESTADO_NO_PERMITIDO`. | `23514` del trigger `geografia_confirmacion`, función `validar_geografia_ficha_confirmada()` de la migración 040. Se conservó el borrador tras ambos rechazos. Al restaurar las ubicaciones del caso de control, la confirmación y su firma quedaron verificadas. |

El alta se reprodujo tanto con nacionalidad distinta del país de origen como con ambos países iguales. Al omitir el municipio en Santa Rosa, el DTO devolvió 400 en `municipioOrigenId` antes de llegar a PostgreSQL. Para atribuir el 409 histórico de confirmación en QA a una de las condiciones observadas se requiere el error original asociado a la solicitud o evidencia de la ubicación persistida. El contrato de errores indica que se debe identificar el `23514` antes de traducirlo a un conflicto de negocio. La clasificación de este incidente incluye el mensaje genérico como problema de diagnóstico.

Compilación de API aprobada. La suite base y el ensayo final con los casos dirigidos registraron cinco pruebas aprobadas cada uno. El guion de diagnóstico temporal se retiró al terminar. El alcance de la prueba fue el DTO y los servicios sobre PostgreSQL, con el código público de confirmación comprobado en el filtro de errores.

## Diagnóstico local: sesión y Ficha Inicial — 2026-12-21

- Alcance: revisión de código y ensayos aislados con valores sintéticos y respuestas HTTP simuladas; no se consultó ni modificó la base de QA ni el contenedor PostgreSQL existente. Los ensayos temporales se retiraron después de ejecutarlos.
- Sesión: el backend emite un token de acceso de 900 segundos y registra una sesión de ocho horas; implementa renovación, pero el frontend actual no guarda ni usa la credencial de renovación. Una prueba de Vitest reprodujo que, tras el vencimiento local, la solicitud sale sin cabecera de autorización, se borra el almacenamiento y un 401 simulado no dispara el evento de sesión no autorizada. Como el contexto de React conserva su estado hasta recibir dicho evento u otra actualización, esto puede explicar encabezado visible y solicitudes 401. No acredita la duración ni la causa exacta de la sesión observada en QA, ni demuestra recuperación del borrador.
- Indicador de guardado: una prueba aislada del asistente de Ficha Inicial rellenó identificación, simuló el rechazo del guardado y comprobó que el paso mostraba «Guardada» antes y después. La etiqueta se calcula con contenido presente en `values`, no con confirmación del último guardado. Se reprodujo el mecanismo de interfaz, no la solicitud concreta de Referencias en QA.
- Continuar borrador: el perfil muestra «Continuar ficha inicial» cuando recibe una ficha con estado BORRADOR; el repositorio consulta la ficha inicial y prioriza borradores. Falta reproducir con datos reales sintéticos y la cuenta creadora para identificar por qué QA recibió la tarjeta vacía, y verificar autorización de edición por actor.
- 409 de creación y confirmación: la revisión confirma que el repositorio agrupa errores de integridad y que la confirmación traduce un `23514` a conflicto. El código público no identifica la restricción concreta del caso reportado. Quedan pendientes reproducciones en PostgreSQL aislado con esquema y catálogos comparables a QA, sin inferir que ambas respuestas tengan causa común.
- Secretaría y fichas confirmadas: el ensayo de sesión muestra un mecanismo posible para solicitudes sin credencial, pero no reproduce esa cuenta ni la solicitud de QA; falta comprobarlo con sesión nueva en el ambiente correspondiente.
- Verificación: pruebas dirigidas existentes de frontend, 21 aprobadas; pruebas dirigidas de servicio y repositorios de backend, 17 aprobadas. Dos ensayos temporales adicionales: uno de expiración local y uno de indicador tras rechazo, ambos aprobados como reproducción del comportamiento actual. Estas pruebas simuladas no sustituyen la prueba HTTP/PostgreSQL ni una regresión de navegador.

## Comprobación de arranque de QA en Neon — 2026-12-15

- En `nuevos_horizontes_qa` se instalaron dos esquemas base, 54 migraciones del plan limpio y seis semillas versionadas. Se verificaron las 22 contraseñas contra sus hashes Argon2id y se compararon las capacidades del PDF privado con la matriz de QA. Las cinco cuentas adicionales de autoría D-24 no admiten inicio de sesión.
- Newman ejecutó 16 solicitudes contra la API local conectada sólo a QA. Beneficiarias sin sesión devolvió 401. Los inicios de sesión, el perfil y las capacidades devolvieron 200 para Secretaría, Medicina y Dirección. Secretaría consultó Fichas Iniciales confirmadas, Medicina descargó el PDF sintético y Dirección consultó el consolidado de 2026. Se cerraron las tres sesiones.
- Se conservó el PDF sintético en el directorio privado configurado para QA. Quedan pendientes los recorridos completos de navegador, la prueba por los demás roles y la matriz de casos positivos y negativos.

## Formato de registro para la próxima ronda de QA

El informe del 10 de diciembre de 2026 sirve como punto de partida para repetir pruebas. Registrarlo como evidencia histórica de una copia local. Cuando se repita un caso, conservar la observación original y añadir el resultado de la versión probada.

### Ficha por hallazgo

| Campo | Qué registrar |
| --- | --- |
| Identificador y título | `QA-AAAAMMDD-NNN` y una frase con módulo, operación y síntoma. Agrupar observaciones solo si comparten el mismo caso reproducible. |
| Tipo | **Incidente** si el resultado contradice un contrato confirmado. **Cambio propuesto** si se solicita un comportamiento nuevo. **Por confirmar** si falta comprobar el permiso, el alcance o la regla. **Comportamiento esperado** si el resultado coincide con lo aprobado. |
| Ronda y versión | Fecha y hora en Guatemala, persona que prueba, ambiente, rama o commit y navegador o cliente API. Indicar la referencia de migraciones y semilla o fixture usada. |
| Rol y contexto del caso | Rol principal o adicional, área, referencia y asignación vigentes cuando apliquen, autoría y estado del registro. Usar identificadores sintéticos y referencias a fixtures. |
| Precondiciones y pasos | Enumerar desde dónde se inicia, qué se selecciona y qué acción se ejecuta. Indicar si se probó en navegador, API o ambos y cuántas veces se reprodujo. |
| Resultado esperado y fuente | Resultado observable y referencia a decisión D-XX, contrato o prueba aprobada. Si la regla sigue abierta, registrar la pregunta y las opciones para el equipo. |
| Resultado observado y evidencia | Mensaje visible, efecto sobre el registro y, cuando aplique, método y ruta, código HTTP e `idSolicitud`. Adjuntar capturas o evidencia de persistencia con datos sintéticos, sin tokens ni datos personales. |
| Impacto y prioridad | Señalar a quién afecta, si bloquea el flujo y si existe una alternativa. Registrar la prioridad cuando se revise con el equipo. |
| Seguimiento | Estado inicial **Por reproducir**. Tras repetirlo, registrar **Confirmado**, **Pendiente de decisión**, **Comportamiento esperado** o **No reproducido**, con la razón. Para implementación posterior registrar responsable, decisión o PR, versión corregida y prueba de cierre. |

En el resumen de cada ronda registrar cuántos casos pasaron, fallaron, quedaron bloqueados o se omitieron, y el motivo de los bloqueos u omisiones. Para cerrar una corrección, repetir el mismo caso en la versión corregida. Si afecta permisos, comprobar también el caso contrario con otra cuenta o contexto.

### Plan de reproducción manual de incidentes pendientes

Se cruzaron el informe del grupo 4 y la revisión por roles del 10 y 19 de diciembre con las pruebas ya registradas. Ejecutar primero la ronda 1, luego la 2 por módulos y al final los controles de la ronda 3. Los identificadores de la tabla sirven para nombrar las evidencias de esta ronda. La carga y las operaciones con PDF quedan fuera.

El [plan de trabajo vigente](PLANES_TECNICOS.md#5-plan-de-trabajo-para-comprobar-los-pendientes--2026-12-30) indica el orden, los responsables propuestos y cómo actualizar el estado cuando haya nueva evidencia. Conservar los identificadores de los casos históricos y distinguirlos de los de cada reproducción nueva.

**Preparación.** Usar las cuentas sintéticas de QA y registrar la versión visible del frontend y de la API, o pedir al equipo el identificador de despliegue si la pantalla no lo muestra. Abrir perfiles de navegador separados o iniciar una sesión nueva al cambiar de cuenta. Para las pruebas por ámbito, confirmar antes cuál es el expediente ficticio activo, quién es la persona asignada, a qué área se derivó y en qué estado están la ficha y el registro infantil. `SYN-FI-001` ya sirvió como control autorizado de consulta para Médico y Psicólogo y `SYN-FI-002` como control fuera de su alcance. Para otros roles se deben verificar las precondiciones de sus propios casos. Usar borradores nuevos para las pruebas de escritura. Si falta una segunda cuenta del mismo rol, un permiso o un caso sintético con la precondición requerida, marcar esa prueba como bloqueada e indicar qué preparación falta.

#### Ronda 1. Bloqueos de sesión y Ficha Inicial

| Caso | Rol o cuenta | Pasos y control | Evidencia adicional |
| --- | --- | --- | --- |
| FI-01 · Vencimiento de sesión y listado | Secretaría (`qa.secretaria`). Médico si reaparece un cierre temprano. | El cierre manual y la reapertura recuperaron el paso y los datos. Queda probar el aviso tras vencimiento automático y verificar los 401 de captura y 403 de listado por separado. | Hora de inicio, última actividad, primer fallo y reapertura. Método, URL e ID de cada 401/403 y versión guardada. |
| FI-02 · «Continuar ficha inicial» | Secretaría autora y otra cuenta con capacidad de captura. | Arreglo probado por API en QA. En la versión desplegada verificar que la tarjeta abra el mismo borrador que la bandeja y que otra cuenta carezca del enlace y de edición. | ID de ficha, autoría y respuestas de resumen, detalle y edición. |
| FI-03 · 400 y 404 de catálogos | Secretaría. | Verificado por el usuario. Los errores reportados ya se revisaron y actualmente no se reproducen. | Se conserva la evidencia histórica. |
| FI-04 · 409 históricos de confirmación | Secretaría (`qa.secretaria`) y responsable de registros de QA. | La confirmación completa desde el frontend ya pasó. Correlacionar los tres IDs históricos con PostgreSQL. Reproducir desde el frontend solo si reaparece el conflicto. | Si reaparece, registrar ID de confirmación, versión, estado y último guardado. En servidor, buscar SQLSTATE, función o restricción por ID. |
| FI-05 · Parentesco de la persona agresora | Secretaría (`qa.secretaria`). | El selector de catálogo y «Otro» ya están implementados. Como regresión en la versión desplegada, guardar un parentesco válido y reabrir Familia. | Opción enviada, respuesta de guardado y valor recuperado. Si falla, registrar el campo y el ID. |
| FI-06 · Residencia extranjera | Secretaría (`qa.secretaria`). | En un borrador, elegir Guatemala y comprobar que cargan departamento y municipio. Repetir en otro borrador con Andorra como residencia, intentar seleccionar ubicación, guardar y reabrir si el sistema lo permite. | Qué campos se habilitan o exigen, sus opciones, si bloquea el navegador o existe un PATCH, respuesta y estado persistido. El criterio de captura sigue en D-34. |

#### Ronda 2. Captura, historial y permisos por módulo

| Caso | Rol o cuenta | Pasos y control | Evidencia adicional |
| --- | --- | --- | --- |
| ÁR-01 · Catálogo clínico y botón tras cancelar | Médico (`qa.medico`) y Psicólogo (`qa.psicologo`). | El 403 del catálogo se reprodujo con Médico y queda bloqueado por D-32. Una vez resuelto, abrir Nueva ficha en un caso habilitado, cancelar y volver a abrir. Comparar con historial y recarga. | ID del catálogo, si sale el alta y estado del botón antes y después de cancelar. |
| ÁR-02 · Historial confirmado, captura y acceso cruzado | Coordinaciones de Medicina, Psicología, Legal y Trabajo Social (`qa.coordinador_medicina`, `qa.coordinador_psicologia`, `qa.coordinador_legal`, `qa.coordinador_trabajo_social`). Para el enlace cruzado, repetir con Trabajo Social (`qa.trabajador_social`) y Médico (`qa.medico`). | Abrir el historial del área y consultar una ficha confirmada de otra autoría sin asignación personal, según D-24. Separar ese control de intentar Nueva ficha en un expediente activo con referencia y asignación vigentes. Repetir el acceso en otra área y observar si el enlace o botón aparece y cómo se comunica el resultado. En Medicina y Psicología, abrir también el historial infantil. | Área y tipo persistido, autoría, estado, derivación y asignación por operación; captura del enlace o botón y del texto de lista vacía; IDs separados de catálogo, listado, detalle y alta. |
| ÁR-03 · Alta infantil durante Admisión | Médico (`qa.medico`). | Secretaría ya guardó y reabrió el hijo desde Familia. La consulta general de Médico y Psicólogo ya se verificó con referencia y asignación. Repetir ahora el alta con Médico en un borrador propio y registrar si reaparece la acción de alta directa desde el perfil. | Capturar por separado el `PATCH .../paginas/familia`, la relectura y, si reaparece, la solicitud del flujo directo. El historial infantil de Coordinación se sigue en ÁR-02. |
| ÁR-04 · Guardería: búsqueda, ficha, responsables y Evolución | Personal y Coordinación de Guardería (`qa.trabajador_guarderia`, `qa.coordinador_guarderia`), con un caso derivado y asignado cuando el flujo lo exija. | Buscar a la madre y abrir Ficha Inicial. En un borrador propio, comprobar si cargan países y se puede iniciar la admisión. En el módulo Guardería, abrir una ficha confirmada y recorrer sus secciones; revisar Nueva ficha, responsables y Hoja evolutiva en sus pantallas. Comparar el caso habilitado y un expediente fuera del alcance. Separar consulta, captura y confirmación conforme a D-31. | IDs de madre, niñez y ficha ficticias, tipo de asignación, ficha BORRADOR o CONFIRMADA, botón exacto y solicitudes por pantalla. Si el bloqueo es visual, registrar qué botón y qué estado lo deshabilitaron. |
| ÁR-05 · Albergue y Hoja evolutiva | Personal y Coordinación de Albergue (`qa.trabajador_albergue`, `qa.coordinador_albergue`). Para Hoja evolutiva, Médico y Coordinación de Guardería. | Ambos roles deben iniciar en `/albergue` y consultar el resumen, las estancias, el historial, los movimientos y las salidas pendientes. Abrir una estancia sintética sin asignación individual y comprobar que el trabajador ve los retornos pendientes sin controles de gestión ni egreso. Los permisos y las cinco consultas ya se verificaron por API conectada a QA. En Hoja evolutiva, abrir el expediente de cada área, consultar una entrada y comprobar si se ofrece la captura en el caso autorizado. | Versión desplegada, destino al iniciar sesión, ID y estado de la estancia ficticia, controles visibles, HTTP y `X-Id-Solicitud`. Para Evolución, registrar área, asignación, filtro y operación. |
| ÁR-06 · Menú y rutas de Digitalización | `qa.digitalizador_ficha_inicial` primero. Comparar después con los digitalizadores de Medicina, Psicología, Legal, Trabajo Social, Guardería y Albergue. | Iniciar sesión, revisar destino y menú, buscar «Capturas propias» o el flujo de migración habilitado. Probar en el navegador rutas directas de Beneficiarias y Nueva ficha ordinaria. Con asignación adicional vigente, repetir solo si QA ya dispone de una cuenta preparada. | Captura de inicio y menú, capacidades efectivas de la sesión, ruta abierta y si la vista o la API bloqueó. Distinguir un flujo autorizado sin entrada de una ruta ordinaria denegada. |
| ÁR-07 · Dirección y Administración general | `qa.directora` y `qa.administrador_general`. | Con Dirección, abrir Reportes y MINGOB; anotar el formato y día de una fecha conocida. Registrar por separado si puede consultar fichas clínicas sintéticas y pedir confirmación de la regla aplicable si hay duda sobre contenido sensible. Con Administración, comprobar página de inicio, visibilidad de Beneficiarias y rutas directas de consulta y alta. | Captura de inicio y menú, ruta, operación y estado. Para MINGOB, fecha de referencia y valor renderizado. Para Dirección, distinguir visibilidad de detalle y acceso al perfil compartido. |

#### Ronda 3. Regresiones y reglas pendientes

| Caso | Rol o cuenta | Qué repetir y cuándo |
| --- | --- | --- |
| RG-01 · Cambios pendientes y recuperación | Secretaría autora. | En una copia con la corrección, verificar primer guardado rechazado, actualización rechazada y guardado exitoso. Usar un rechazo controlado en un entorno aislado. Registrar indicador «Pendiente» o «Cambios pendientes», valores conservados y valor que se recupera después de reabrir. Un 401 de una sesión anterior se valida mediante una prueba controlada de Codex. |
| RG-02 · Correcciones en la interfaz desplegada | Secretaría para Referencias y municipios; Coordinación de Medicina/Psicología para enlaces infantiles. | Si la compilación bajo prueba incluye los arreglos, comprobar que se guardan las etiquetas Psicología y Trabajo Social combinadas con CAIMUS, Consulado de México o Patronato del Diabético; guardar una referencia externa y cambiar a Ninguna, reabrir y verificar que se retiró. Para municipios, repetir los dos rechazos conocidos y una ficha válida solo si la preparación permite llegar al endpoint. Comprobar los enlaces infantiles desde el expediente sin pedir el listado general. La evidencia previa cubre API conectada a QA o frontend local, según cada caso. |
| RG-03 · Validaciones visibles y reglas de captura | Secretaría. | Probar 13 y 14 dígitos ficticios en búsqueda y en Familia, y una búsqueda por nombre como control. Recorrer los ocho pasos para contrastar asteriscos con validación. Registrar en qué campo aparece «Otro», qué medios exige Violencia psicológica y qué opciones iniciales aparecen en fecha y país. Registrar comportamiento actual de selección única y exclusividad en violencia, medio, riesgo, referencias y acciones. Las solicitudes de cambio se resuelven según D-17 y D-34. |
| RG-04 · Incidentes con causa y rechazos de estado | Codex por API en un entorno autorizado, con los roles de cada operación. | Conservar el diagnóstico del catálogo retirado de acompañantes y del conflicto de alta fuera de Quetzaltenango. Verificar estos casos solo para confirmar el comportamiento de una versión o una corrección. Usar la tabla de 409 de esta guía para contrastar borrador, confirmada, inactiva y operación repetida. Correlacionar los IDs originales de los tres 409 de confirmación si hay registros suficientes. |

#### Entrega de evidencia y salida para el plan de arreglos

1. Antes de repetir, abrir **Herramientas de desarrollo → Red**, activar **Conservar registro**, filtrar **Fetch/XHR** y limpiar el historial de solicitudes del caso anterior.
2. Guardar por intento el caso, la cuenta o rol efectivo, el área, el expediente ficticio, ficha y versión, autoría, derivación y asignación cuando correspondan. Anotar versión probada, navegador, fecha y hora de Guatemala, precondiciones, pasos, esperado según la regla vigente y resultado real.
3. De cada solicitud relevante, guardar método, URL efectiva, estado HTTP, `X-Id-Solicitud`, código público, mensaje y `errores[].campo`. Guardar solo los campos ficticios del cuerpo que explican el caso. Si el botón está oculto, deshabilitado o bloqueado y no hubo solicitud, guardar captura de la pantalla y anotar «sin solicitud».
4. Para sesiones, guardar la secuencia de inicio, última actividad, primera falla y reapertura. Para guardados, anotar qué versión y valores reaparecen. Para permisos, conservar también el control permitido o fuera de alcance. Compartir capturas o extractos con datos ficticios y retirar token, cookies, contraseñas, DPI/CUI y datos personales.
5. Entregar un resultado por caso. **Confirmado** requiere pasos reproducibles, un resultado que contradice una regla vigente y evidencia. **Comportamiento esperado** aplica cuando el rechazo corresponde a estado o alcance; un mensaje confuso puede quedar como incidente de interfaz separado. **Pendiente de decisión** aplica si falta una regla institucional. **No reproducido** y **Bloqueado** deben indicar versión, control probado y motivo. Si el incidente histórico no se puede correlacionar, conservarlo separado de una reproducción nueva.

## Merge de main en módulos de atención — 2026-12-15

- `pnpm run check` aprobó el inventario de 56 migraciones y sus cinco pruebas, el chequeo de tipos, 234 pruebas de backend, 325 pruebas de frontend y ambas compilaciones. Se omitieron ocho pruebas de backend y tres de frontend.
- `node --test test/admision-consolidada.integration.cjs` aprobó cinco pruebas en PostgreSQL local desechable. Incluyó la consulta de fichas firmadas por Secretaría, las operaciones de estado del expediente y el ensayo de capacidades B.1. Queda pendiente la verificación en ambientes compartidos.

## Ensayo integral de Documentos en clon local — 2026-12-13

- Se creó `nh_frente_c_documents_test` como copia local de `nh_frente_c_demo`; las escrituras del ensayo quedan aisladas del Docker base y de Neon.
- El arnés `test/zzz-documentos-unificados.integration.cjs` no aporta sesión. Sin `AUDIT_ACTOR_USERNAME` válido, el bootstrap registra `No existe el actor técnico para el descarte automático` y la aplicación no inicia el ensayo. Con una cuenta sintética existente sólo en el clon, arrancó: pasaron 2 de 12 escenarios y fallaron 10. La mayoría de las solicitudes protegidas recibió 401 `AUTENTICACION_REQUERIDA`; otros casos dependientes fallaron en cascada al no existir el documento creado, y la consulta de variantes produjo el 42703 por la columna retirada. No se eludieron guards.
- El ensayo también detectó una consulta obsoleta del test que leía `formulario_area.area_id` (retirada por 042). Se corrigió para derivar el área mediante `tipo_formulario` y se comprobó en el clon con fichas sintéticas de Medicina y Psicología. `node --check` y `test/documentos-arquitectura.unit.cjs` pasaron (6/6).
- Resultado: el recorrido HTTP positivo de carga/versionamiento/descarga/anulación queda bloqueado hasta que el test use una sesión y capacidades válidas acordes al contrato de Seguridad y D-29. El error inicial 42703 pertenecía al SQL del arnés; no se atribuye a la API documental.

## Regresión de PostgreSQL local para Atención — 2026-12-13

- Se repitieron `test/medicina-neon.integration.cjs`, `test/albergue-neon.integration.cjs` y `test/guarderia-responsables-neon.integration.cjs` contra `nh_frente_c_demo` en Docker local (127.0.0.1:5434): 3/3 aprobadas, sin omisiones.
- Medicina verificó historial/cursor; Albergue, ingreso, nacimiento, movimientos y egreso auditado; Guardería, responsables auditados y versionados. Son escenarios transaccionales reversibles con datos sintéticos.
- La primera invocación se detuvo antes de conectar porque el archivo temporal usó `localhost`; se corrigió a `127.0.0.1` y la repetición pasó. La URL temporal quedó fuera del repositorio con permisos privados. No se usó Neon.
- Alcance no cubierto: recorridos React/API autenticados para todos los roles, Psicología y Legal con persistencia, Documentos E2E y decisiones/contratos abiertos en D-25 a D-33.

## Sincronización con main y control integrado — 2026-12-13

- Se incorporó `origin/main` hasta `411ed5d` (incluye PR #65) en Frente C mediante merge `c373758`, sin conflictos.
- La migración 058 elevó el inventario a 56 scripts y el plan limpio a 54. Se actualizaron las dos expectativas obsoletas del test de inventario; no se ejecutó la migración en ninguna base.
- `pnpm run check` aprobó: inventario y 5 pruebas, typecheck web, backend 45 suites/233 pruebas (3 suites y 8 pruebas omitidas), frontend 49 archivos/325 pruebas (3 archivos y 3 pruebas omitidas), builds API y web. El estado de BD permanece `NO_VERIFICADO`.
- El control cubre código y compilación; no acredita compatibilidad con Neon ni recorridos PostgreSQL de escritura.

## Correcciones personales expiradas en Legal y Trabajo Social — 2026-12-13

- En Docker local `nh_frente_c_demo` se probaron fichas confirmadas de Legal y Trabajo Social con sesiones temporales de sus cuentas sintéticas autoras. Para cada caso, la autorización se marcó temporalmente como aprobada y vencida; se envió un PATCH con un campo válido del área.
- Ambas solicitudes recibieron HTTP 403 `ACCESO_DENEGADO`. PostgreSQL conservó la versión 6 en las dos fichas. La prueba confirma el rechazo de la autorización vencida para estos dos casos.
- Se restauraron íntegramente ambas autorizaciones a su estado previo (`REVOCADA`) y se eliminaron las sesiones temporales. No se utilizó Neon ni se modificaron datos institucionales.
- El primer PATCH vacío recibió 400 `EMPTY_PATCH` antes del control de vigencia; los ensayos válidos usaron un campo permitido. Pendientes: otros roles/áreas, recorrido desde React y validación integral de autorizaciones.
- Se añadió una regresión unitaria al repositorio compartido: comprueba el filtro por autorización `APROBADA` no vencida, el rechazo sin autorización vigente y la ausencia de `UPDATE`. Suite dirigida: 5/5 aprobada.

## A.1 — Casilla «Otro» en Ficha Inicial — 2026-12-12

- La casilla se muestra junto al selector y representa una única elección. Cuando la ficha se reabre con «Otro», la casilla aparece marcada y el detalle guardado queda visible. Las categorías específicas conservan su selector.
- Pasaron 17 pruebas dirigidas de Admisión, el chequeo de tipos y la compilación web. Las pruebas verificaron la opción fuera del desplegable, la reapertura de «Otra discapacidad» con su detalle y el envío de `OTRO` con el documento alternativo sin arrastrar el DPI que se había introducido antes de cambiar el tipo.

## Merge de main en Ficha Inicial — 2026-12-12

- `pnpm run check` aprobó la revisión de tipos, las compilaciones de API y web, 233 pruebas de backend y 325 de frontend. Se omitieron ocho pruebas de backend y tres de frontend.
- El manifiesto validó 56 migraciones y las cinco pruebas del inventario aprobaron. El plan limpio incluye 54 scripts tras incorporar `058_acciones_ficha_inicial.sql`.
- Los ensayos de Admisión y DPI aprobaron seis pruebas en PostgreSQL desechable, incluida la consulta de fichas firmadas por Secretaría. Queda pendiente la verificación en ambientes compartidos.

## A.1 — Consulta de fichas confirmadas por Secretaría

- Newman contra Nest y PostgreSQL local `nh_pruebasrutas` verificó dos páginas de fichas firmadas por la cuenta de Secretaría y el detalle en `200`. Sin sesión devolvió `401`. Coordinación de Medicina recibió `403` para el listado de confirmadas y `404` para el detalle de Secretaría. La bandeja de borradores conservó la autoría, y editar una ficha confirmada devolvió `409` y preservó la versión. Se cerraron las sesiones de prueba.
- Compilación de API aprobada, 17 pruebas dirigidas de backend y seis del asistente React aprobadas.
- El ensayo de Admisión en PostgreSQL desechable pasó cinco pruebas. La regresión de Secretaría comprobó el filtrado por firma, el rechazo para otra cuenta con el mismo alcance de consulta y la exclusión de una ficha histórica sin firma por cuenta.

## Merge de main y protección del detalle de Psicología — 2026-12-11

- Se integró `origin/main` (`7b41da3`, PR #63) en `refactorizacion/modulos-atencion` con el merge `14b8611`; no hubo conflictos y el árbol quedó consistente.
- `pnpm run check` aprobó: inventario de 55 migraciones válido y 5 pruebas; typecheck web; backend 44 suites/220 pruebas aprobadas (3 suites/8 omitidas); frontend 49 archivos/324 pruebas aprobadas (3 archivos/3 omitidas); builds API y web. El inventario reportó BD `NO_VERIFICADO`.
- Psicología de mujeres ya no admite en la escritura los campos `hijosVivosReportados` y `hijosFallecidosReportados`, cuyas columnas retiró la migración 041. Alta y edición los rechazan con `DATOS_INVALIDOS` por campo antes de ejecutar SQL de detalle. Las pruebas dirigidas comprobaron 400, alta sin abrir transacción y edición sin emitir `UPDATE` del detalle.
- Verificación dirigida: `pnpm exec jest --config jest.config.cjs --runInBand src/modules/formularios/shared/formulario-tipos.spec.ts src/modules/formularios/shared/formulario-shared.repository.spec.ts`, 2 suites/6 pruebas aprobadas.
- La UI todavía muestra esos campos y comunica el error del API; el valor no se guarda. D-28 mantiene pendiente definir la fuente/persistencia. No se modificó el esquema ni se escribió en Neon.

## Regresión PostgreSQL local del Frente C — 2026-12-10

- `node --test test/admision-consolidada.integration.cjs` aprobó 4/4 escenarios en un contenedor PostgreSQL 16 efímero, instalado con el manifiesto y semillas sintéticas y eliminado al terminar. El bloque B.1 verificó el aislamiento del historial confirmado por área y la denegación de expedientes ajenos; no ejecutó escrituras autenticadas de Legal ni completa sus recorridos.
- En `nh_frente_c_demo` (Docker local, puerto 5434), `test/medicina-neon.integration.cjs`, `test/albergue-neon.integration.cjs` y `test/guarderia-responsables-neon.integration.cjs` aprobaron 3/3. Cubrieron historial/cursor de Medicina, movimientos y egreso auditado de Albergue, y responsables versionados/auditados de Guardería. Las suites ejecutan sus cambios dentro de transacciones reversibles.
- Ambas corridas usaron URLs temporales protegidas y datos ficticios; no consultaron ni escribieron en Neon. Estos resultados no verifican React, el control de acceso por todos los roles, documentos privados ni la integración de autenticación de `test/legal-orm.integration.cjs`.

## Proyección de área en Legal y lectura ORM de C — 2026-12-10
- La consulta compartida autorizada de Psicología se ejecutó en el mismo Docker local con la cuenta sintética de coordinación: devolvió 2 fichas `PSICOLOGIA_MUJER`, ambas con `areaId` derivado. No ocurrió `42703`; la prueba fue de repositorio/SQL, no de React o HTTP.

- La respuesta del listado y detalle de referencias de `LegalRepository` ya deriva `areaId` desde `tipo_formulario` y no expone la relación interna. En Docker `nh_frente_c_demo`, lecturas TypeORM devolvieron 5 fichas Legal y 3 referencias, y el detalle de referencia conservó `areaId`. Social devolvió 5 fichas con área derivada. No se escribieron datos.
- `pnpm run build:api` aprobó. `pnpm test` aprobó: 43 suites/216 pruebas; 3 suites y 8 pruebas omitidas.
- La suite `test/legal-orm.integration.cjs` sigue bloqueada en su preparación HTTP: intenta crear la referencia sin iniciar sesión y recibe 401; por ello sus casos dependientes del hook fallan antes de ejecutarse. Se agregó `TipoFormularioEntity` a su DataSource para completar el metadato ORM, pero no se eliminó ni sorteó la autenticación. La adaptación de esa suite requiere una sesión de prueba válida conforme al contrato de B.
- Las verificaciones usaron exclusivamente el Docker local; el `.env` sigue apuntando a Neon y no se usó para escrituras.

## Control integrado tras sincronizar la rama — 2026-12-10

- `pnpm run check` aprobó después de integrar los cambios remotos de Frente C: inventario de 55 migraciones válido y cinco pruebas de inventario aprobadas; el estado de BD permaneció `NO_VERIFICADO`.
- Typecheck web aprobado. Backend: 43 suites aprobadas, 3 omitidas; 216 pruebas aprobadas, 8 omitidas. Frontend: 49 archivos aprobados, 3 omitidos; 324 pruebas aprobadas, 3 omitidas. Compilaciones API y web aprobadas.
- El control no ejecuta los recorridos PostgreSQL ni demuestra autorización por rol. El `.env` local continúa apuntando a Neon; por seguridad no se iniciaron pruebas de escritura con esa configuración. El Docker local de Frente C no tiene expedientes sintéticos cargados.

## Control integrado de la rama — 2026-12-09

- `pnpm check` finalizó correctamente: manifiesto de 55 migraciones válido y cinco pruebas de inventario aprobadas. El propio control declara el estado de la BD como NO_VERIFICADO.
- TypeScript web y compilaciones de API y web finalizaron sin errores.
- Backend: 43 suites aprobadas, tres omitidas; 216 pruebas aprobadas y ocho omitidas. Frontend: 49 archivos aprobados, tres omitidos; 324 pruebas aprobadas y tres omitidas.
- Esta verificación cubre código y contratos automatizados; no acredita Neon ni cambia las dependencias institucionales abiertas de A, B y E.

## Nueva versión documental desde React — 2026-12-09

- La suite de `DocumentsPage` ahora envía una segunda versión con PDF sintético y verifica el multipart: conserva la ficha y el identificador del documento anterior, incluye el motivo del cambio y el archivo. La suite dirigida aprobó 20 pruebas.
- Alcance: prueba de interfaz React con API simulada. El recorrido real en Chrome del versionamiento, descarga desde navegador y almacenamiento institucional privado siguen pendientes; no se consideran verificados por esta prueba.

## Compatibilidad ORM de la cabecera de formularios — 2026-12-09

- PostgreSQL Docker confirmó que `formulario_area` no contiene `area_id` ni `identidad_al_atender`. La entidad ORM estaba modelando ambas columnas. Se ajustó la resolución del área a `tipo_formulario.area_id`; la identidad se mapea a las columnas individuales vigentes, pendiente de resolver en D-33 qué fuente debe llenarlas.
- Consulta TypeORM de sólo lectura sobre datos sintéticos del Docker: se cargó la relación tipo/área y se recuperaron 5 fichas Legal, 5 Social y 4 Guardería; todos los resultados tenían `areaId` y área. No se escribió ni migró la base.
- Jest API: 43 suites aprobadas, 216 pruebas aprobadas y 8 omitidas. Las pruebas unitarias no cubren la fotografía de identidad ni escrituras contra PostgreSQL; esas altas siguen pendientes de D-33.

## Compatibilidad de Hoja Evolutiva y fixtures — 2026-12-09

- La inspección de la 040 confirmó que el bloque 067 elimina `entrada_evolutiva.formulario_id` y convierte la identidad de la bitácora a expediente, área y niño. La 042 también elimina `formulario_area.area_id`. Las rutas públicas y altas de Evolución siguen usando ambas relaciones antiguas; la resolución del contrato queda pendiente en D-25 y puede producir 42703.
- La preparación del laboratorio PostgreSQL 16 Docker llegó a aplicar el manifiesto y cargar `test/fixtures/registros-area.sql` sin modificar Neon ni las otras bases Docker. El intento directo de crear una entrada con `formulario_id` falló con 42703, conforme al esquema vigente.
- `test/registros-area.integration.cjs` no constituye una E2E válida después de integrar Seguridad: ejecuta solicitudes sin credenciales y todas reciben 401. No se cambió Seguridad para hacer pasar esa suite. La autorización y adaptación del test dependen de B y del contrato D-25.
- Las fixtures posteriores a la migración 042 de Legal, Social y `registros-area` se ajustaron para no insertar `formulario_area.area_id`, ni columnas `cui`/`consulta_medica.tipo` retiradas; incluyen las precondiciones sintéticas de ficha inicial y responsable. Legal cargó una ficha; Social cargó nueve entradas por expediente/área. Falta repetir la suite HTTP una vez resueltas autenticación y contrato público.
- La fixture de Social se ejecutó hasta el final contra el esquema limpio completo en Docker 16: cargó 9 entradas directas, 8 de Trabajo Social y 1 de Legal. No se conectó a Neon.

## Catálogo de formularios clínicos — 2026-12-09

- Durante el login real de la cuenta sintética `qa.medico` en Docker, el contexto de sesión incluyó el identificador profesional. Sin embargo, `GET /api/v1/tipos-formulario` respondió 403; los logs locales confirman la ruta. El endpoint compartido no declara política de sesión ni permiso y el guard de Seguridad rechaza la ruta. No se modificó backend, permiso ni guard.
- Medicina y Psicología ahora muestran el error del catálogo con acción de reintento. El alta no se abre ante error ni cuando no hay variantes disponibles; el panel mantiene su bloqueo de `Crear borrador` si los estados no están listos. Las fichas existentes siguen disponibles para consulta.
- Resultado dirigido: cuatro suites de páginas de Medicina y Psicología aprobadas, 25 pruebas, cero fallos. Esto valida estados de interfaz bajo mocks; el flujo de captura real permanece bloqueado por la definición pendiente D-32 con Seguridad (Frente B).

## Recorrido reversible de Albergue en Docker — 2026-12-09

- `test/albergue-neon.integration.cjs` admite `NH_ALBERGUE_DOCKER_TEST_URL_FILE`, limitado al PostgreSQL local de Frente C. Usa SYN-FI-003 como borrador rechazado y SYN-FI-002 como ficha confirmada por la semilla. Se conserva el modo de Neon aislado.
- Dos ejecuciones locales consecutivas aprobaron ingreso, nacimiento, historial, salidas con persona externa o cuenta interna, retorno, egreso, restricciones de estado y auditoría. El rollback retiró la estancia sintética. Sin variable de conexión, la prueba se omite.

## Egreso concurrente de Albergue en Docker — 2026-12-09

- Personal operativo con asignación recibió 403 al solicitar el egreso. Dos solicitudes concurrentes de Coordinación para la misma estancia sintética devolvieron 201 y 409 ESTANCIA_FINALIZADA. La consulta de detalle confirmó el cierre y PostgreSQL registró un solo evento de egreso con la cuenta y el motivo.
- Se comprobó además que la estancia infantil vinculada quedó egresada. En una prueba separada de repositorio y transacción reversible en Docker, Coordinación sin asignación vigente recibió 403 y, al tener asignación con salida temporal abierta, recibió SALIDA_TEMPORAL_EXISTENTE. La estancia siguió abierta, sin evento de egreso, y el rollback retiró la estancia sintética.

## Confirmación de ficha de Guardería en Docker — 2026-12-09

- Coordinación creó una ficha con datos sintéticos en un expediente referido y asignado. Sin responsable identificado, la confirmación devolvió 400 con el campo `responsables`; PostgreSQL conservó el borrador, su versión y la firma vacía.
- Tras registrar al responsable con nombre, DPI sintético, parentesco y teléfono, la confirmación devolvió 201. PostgreSQL registró el estado CONFIRMADO, la firma de la cuenta de Coordinación, la fecha y el evento de cambio de estado. Este ensayo usó HTTP y corresponde a la ficha de Guardería. D-31 regula por separado la Ficha Inicial.

## Escritura de paternidad con identidad conocida en Docker — 2026-12-09

- Coordinación creó un vínculo legal sintético con HTTP 201 y editó el teléfono con 200. PostgreSQL confirmó el vínculo con el niño seleccionado y el incremento de versión. La versión anterior fue rechazada con 409.
- El personal operativo recibió 403, el cruce de otro expediente 404 y el alta sin nombre 400. Este último caso y la reutilización o edición de identidades compartidas siguen pendientes de D-30.

## Ensayo reversible de responsables de Guardería en Docker — 2026-12-09

- `test/guarderia-responsables-neon.integration.cjs` admite `NH_GUARDERIA_DOCKER_TEST_URL_FILE` y utiliza SYN-FI-001 con Coordinación asignada. El alta y edición conservaron la auditoría; se verificaron el rechazo de versión anterior, el cruce de expediente y la ausencia de autorización. El rollback retiró la ficha, el responsable y sus revisiones.
- Pasaron los tres ensayos de Albergue, Medicina y responsables de Guardería en una ejecución secuencial sobre Docker. Se conserva la opción de Neon aislado para las tres pruebas.

## Responsables y paternidad de Guardería en Docker — 2026-12-09

- Control integrado de la rama: inventario válido y cinco pruebas de migraciones aprobadas, tipos web correctos, 216 pruebas de API y 316 de React aprobadas, ocho y tres omitidas respectivamente. Compilaron API y web.

- En el expediente sintético asignado, Coordinación obtuvo 200 para responsables y paternidad. El personal operativo obtuvo 200 para responsables con exactamente nombre, CUI y parentesco, 403 para paternidad y 403 al intentar dar de alta un responsable. PostgreSQL conservó la versión de la ficha después del rechazo.
- Coordinación obtuvo 404 al usar el identificador del niño o la ficha bajo otro expediente. Secretaría y Digitalización recibieron 403 en las lecturas del caso sintético correcto. D-31 sobre creación y consulta completa de Ficha Inicial conserva su verificación independiente.

## Guardería y Hoja Evolutiva en Docker — 2026-12-09

- El ensayo desechable de Admisión aprobó sus cuatro pruebas. React aprobó 138 pruebas de Guardería, Legal, Social y Admisión. Tres pruebas de servidor quedaron omitidas.
- Con cuentas sintéticas, Coordinación de Guardería pudo buscar por nombre, listar sus borradores y consultar la niñez de dos expedientes. Personal operativo pudo buscar por nombre, recibió 403 en borradores y 404 en ambos listados infantiles. Digitalización recibió 403 en búsqueda y borradores y 404 en ambos listados infantiles. D-31 sigue pendiente: esta ronda no probó alta ni confirmación.
- La lectura interna de Social se revalidó mediante su repositorio con siete entradas sintéticas y una entrada de Legal ya sembrada. Devolvió las cinco más recientes del primer expediente y una del segundo, separó el área y el rollback eliminó las entradas de prueba.
- El endpoint público de Hoja Evolutiva devolvió 403 con Trabajo Social operativo y su coordinación. En Docker se confirmó que la tabla vigente vincula la entrada por expediente, área y niño. El servicio público lee y escribe mediante el vínculo retirado `entrada_evolutiva.formulario_id` y todavía usa un ámbito local. Antes de habilitarlo se requiere adaptar persistencia y autorización de sesión de acuerdo con D-25.

## Consulta y descarga documental en Docker — 2026-12-09

- Se probaron 24 solicitudes HTTP a listado, metadatos, versiones y descarga del PDF sintético. Medicina y Dirección obtuvieron una fila, metadatos, una versión y el PDF con cabecera válida y `Cache-Control: no-store`. Coordinación de Medicina, Legal y Secretaría obtuvieron listados filtrados sin el documento y 403 en las tres rutas por ID. Sin sesión, las cuatro rutas devolvieron 401.
- Una transacción de prueba en Docker retiró temporalmente sólo `descargar:documentos_area` para Medicina. El repositorio autorizó consultar el mismo documento y rechazó descargar con 403. Tras el rollback, volvió a autorizar la descarga. La separación se probó en repositorio y no mediante HTTP con una cuenta permanente. Pasaron seis pruebas de arquitectura y 26 de React.
- La carga multipart de un PDF sintético y su segunda versión devolvieron 201 por el proxy de Vite. El historial devolvió las dos versiones y PostgreSQL confirmó el mismo expediente y área. Se rechazaron la carga desde otra área y la ficha de otro expediente con 403, y el contenido inválido con 415.
- Coordinación de Medicina, con una asignación sintética de cinco minutos, anuló la segunda versión con 201. El profesional sin capacidad recibió 403 y una versión de registro incorrecta recibió 409. El archivo anulado devolvió 409, el anterior conservó su descarga con 200 y el historial conservó ambas versiones.
- Desde Chrome, Medicina cargó un PDF sintético mediante React/Vite: la API devolvió 201, la pantalla mostró el éxito y PostgreSQL conservó la fila como versión 1 asociada al expediente y al área. La prueba no acredita el versionamiento desde la interfaz ni el almacenamiento privado institucional.
- Quedan pendientes la auditoría de descarga y el recorrido de versionado desde la interfaz. D-03 mantiene pendiente el almacenamiento institucional.

## Capacidad de captura de Trabajo Social en React — 2026-12-09

- El listado y el editor de Trabajo Social consumen la capacidad efectiva `gestionar:fichas_sociales` devuelta por sesión para mostrar captura, edición y confirmación. La autorización de ámbito y caso sigue en la API.
- Pasaron 25 pruebas dirigidas de React, incluida la regresión del editor en un contexto de sólo lectura con la capacidad efectiva. Una prueba quedó omitida. Pasó el chequeo de tipos web.
- En Chrome, la cuenta sintética de Trabajo Social capturó las cinco secciones, guardó el borrador 47 y lo reabrió tras recargar. La confirmación desde la interfaz dejó la ficha en modo de solo lectura; PostgreSQL conservó CONFIRMADO, versión 3 y la firma de la cuenta autora.
- La cuenta sintética de Coordinación pudo consultar las fichas listadas. El acceso directo al borrador ajeno devolvió 404 y la pantalla indicó que el registro no se encontró. La API confirmó los estados 200 del listado y 404 del detalle.

## Captura de ficha Legal desde Chrome — 2026-12-09

- La cuenta de abogacía tenía `gestionar:fichas_legales` en la API, pero React mostraba el editor en solo lectura. El listado y editor de ficha Legal consumen ahora esa capacidad de sesión para las acciones de captura. El ámbito sigue comprobándose en el servidor.
- En Chrome se completaron las cuatro páginas y se comprobó el borrador sintético persistido en Docker. Tras expirar el límite normal de autenticación, una sesión nueva reabrió el borrador y conservó su contenido tras recargar. La confirmación en Chrome devolvió 201 y PostgreSQL registró CONFIRMADO con la firma de la cuenta autora.
- Pasaron 39 pruebas dirigidas de React, una quedó omitida y pasó el chequeo de tipos web.

## Captura y confirmación de Legal y Trabajo Social en Docker — 2026-12-09

- Las cuentas profesionales asignadas crearon sus borradores (201). La confirmación incompleta devolvió 400 y la cuenta de la otra área recibió 403. Tras guardar el detalle sintético (200), ambas confirmaciones devolvieron 201.
- PostgreSQL confirmó la firma de la cuenta profesional, la fecha de firma y exactamente un evento de transición de BORRADOR a CONFIRMADO por formulario. Las fichas sintéticas quedan en el laboratorio. Falta repetir el recorrido desde la interfaz de React.

## Correcciones personales de Legal y Trabajo Social en Docker — 2026-12-09

- A través del proxy de Vite se comprobó la solicitud de Social y se reutilizó la solicitud pendiente sembrada de Legal. En ambos casos, la coordinación ajena recibió 403 al aprobar y la coordinación del área aprobó con 201.
- El autor recibió 403 al editar antes de aprobar, 200 al guardar una corrección autorizada y 403 al volver a editar después de la revocación. PostgreSQL conservó la cuenta firmante, incrementó una vez la versión y registró ambas autorizaciones como REVOCADA.
- Se comprobaron ocho eventos en `revision_registro`: solicitud, aprobación, guardado y revocación por área. La auditoría identificó la cuenta autora y la de coordinación, conservó los motivos y registró el cambio de versión 5 a 6 en ambas fichas. El plazo calculado fue de 24 horas desde la aprobación en ambos casos.
- Quedan pendientes el rechazo al intentar editar tras el vencimiento efectivo y el recorrido desde la interfaz. Los cambios se limitaron a Docker local con datos sintéticos.

## Confirmación de Psicología en Docker — 2026-12-09

- Se intentó confirmar un borrador sintético de mujeres y otro de niñez con su autor y con una cuenta de coordinación ajena a la captura. Las cuatro solicitudes devolvieron HTTP 403. Ambos registros conservaron el estado BORRADOR, la versión 4 y la firma vacía.
- El repositorio exige autoría y tiene validaciones de confirmación para Guardería, Legal, Social y Medicina. Psicología queda detrás de la denegación de variantes sin validación de contenido clínico. El plan mantiene esta confirmación pendiente. Falta acordar en D-04 la validación de cada variante antes de habilitarla.

## Guardado por autor y control de versiones en Docker — 2026-12-09

- La cuenta sintética autora abrió y guardó un borrador de Psicología de mujeres y otro de niñez con HTTP 200. El guardado cambió la fecha, incrementó una vez la versión y conservó la autoría en PostgreSQL. La API devolvió 404 a otra área y 409 ante la versión anterior.
- El autor abrió un borrador de Referencia Legal con HTTP 200. El guardado por el endpoint compartido devolvió 403 y dejó la fila intacta; este flujo excluye esa variante. Falta verificar el guardado por el endpoint propio de referencias, que permanece cerrado por defecto en el inventario B.1.
- Las escrituras se limitaron a datos sintéticos de Docker local.

## Detalle de formularios por área y estado en Docker — 2026-12-09

- Se hicieron 54 consultas HTTP de detalle por ID a través del proxy de Vite, sobre un confirmado y un borrador sintéticos de cada una de nueve variantes: tres de Medicina, dos de Psicología, Legal, Referencia Legal, Social y Guardería.
- Coordinación del área recibió 200 para los nueve confirmados y 404 para los nueve borradores ajenos. Una coordinación de otra área recibió 404 en los 18 casos y el acceso sin sesión recibió 401 en los 18 casos.
- Alcance: consulta de detalle y aislamiento de las cuentas y registros probados. Quedan pendientes la lectura del borrador por su autor y los flujos de escritura, confirmación y corrección.

## Lecturas de coordinación por expediente en Docker — 2026-12-09

- Sobre `e99774b`, cuatro cuentas sintéticas de coordinación iniciaron sesión a través del proxy de Vite. Medicina y Psicología consultaron el listado compartido con los tipos `MEDICINA_MUJER` y `PSICOLOGIA_MUJER`; Legal y Trabajo Social usaron sus listados propios.
- Ocho solicitudes devolvieron HTTP 200. Cada coordinación recibió dos fichas en SYN-FI-001 y cero en SYN-FI-002. La prueba cubrió esos listados mediante HTTP. Quedan por verificar otras variantes, persistencia, confirmación y correcciones.

## Laboratorio Docker local del Frente C — 2026-12-09

- PostgreSQL 16 en `nh-postgres-frente-c`, puerto local 5434. En `nh_frente_c_demo` se aplicaron los dos esquemas base y las 53 migraciones del plan oficial con detención ante errores. Se omitieron 025 y 029 conforme al manifiesto. La semilla oficial dejó 27 cuentas y cinco fichas de atención sintéticas antes del arranque.
- Sobre `19ae027`, la API compiló y arrancó. A través del proxy de React, la ruta de login respondió 200 y Secretaría recibió HTTP 200 al iniciar sesión y consultar Beneficiarias, países y borradores. Estas comprobaciones HTTP no cubren captura ni reapertura desde navegador.
- Coordinación de Albergue inició sesión con HTTP 200 y recibió HTTP 403 en estancias e historial. Falta verificar la política por operación y estancia con Seguridad antes de habilitar esas lecturas.
- Tras confirmar D-25, la API devolvió 200 para listado, detalle e historial, y 201 para búsqueda con Coordinación. Respondió 403 al trabajador en listado y a Secretaría en detalle, y 401 sin sesión en historial.
- Con el frontend actualizado en 5176 y su proxy a la API de 3003, Coordinación recibió 200 en login, estancias e historial. Resumen, movimientos y salidas pendientes devolvieron 403. Pasaron 19 pruebas de React de Albergue en seis archivos.
- Tras la ampliación confirmada, el proxy de Vite devolvió 200 a Coordinación en resumen, movimientos, salidas pendientes, estancias e historial. Para las mismas cinco rutas devolvió 403 al trabajador y 401 sin sesión. La compilación API y las tres pruebas del inventario aprobaron.
- La ejecución y los datos de prueba se limitaron a Docker local.

## Integración local de main en módulos de atención — 2026-12-09

- `pnpm run check`: inventario de 55 migraciones, cinco pruebas de inventario, chequeo de tipos web, 216 pruebas del backend y 316 del frontend aprobadas y compilación de API y web. Se omitieron ocho pruebas del backend y tres del frontend que requieren configuración de integración.
- Las pruebas adicionales de arquitectura, manejo de PDF, Admisión, Guardería y DPI registraron 14 aprobadas, con PostgreSQL 16 desechable para Admisión, Guardería y DPI. Los tres ensayos específicos de Neon (Albergue, responsables de Guardería e historiales de Medicina) quedaron omitidos.
- Se verificó en React la autorización del transporte PDF, la conservación de una sesión renovada ante un 401 de una solicitud anterior y la recuperación ante respuestas inciertas. No se ejecutaron escrituras ni migraciones en ambientes compartidos.

## Frente C — verificación de contexto en el listado de Guardería

El cliente valida el tipo, el niño inscrito seleccionado y el expediente de todas las fichas que recibe. Se comprobó una respuesta válida y el rechazo de respuestas de otro niño, otro expediente y otra área. Pasaron 59 pruebas de Guardería y el chequeo de tipos. Una prueba con servidor quedó omitida. Los rechazos de la API por rol o expediente siguen pendientes de D-25 y D-31.

## Frente C — permisos de Ficha Inicial para Guardería

En refactor de pruebas, con una consulta de solo lectura, sólo coordinación tenía habilitados `crear:ficha_inicial` y `confirmar:ficha_inicial`. Ninguno de los tres roles tenía `consultar:ficha_inicial` explícito. Coordinación y personal operativo tenían consulta del perfil compartido. D-31 confirma creación y consulta de todos los campos para los tres roles. La brecha queda registrada para A/B.

## Frente C — alta incierta en Medicina

Las pantallas de beneficiarias y niñez requieren consultar el listado tras perder la respuesta de un alta. La regresión de niñez comprobó que un fallo de consulta y el cierre del panel mantienen bloqueada una segunda creación. La consulta exitosa reabrió el acceso al listado sin repetir la escritura. Pasaron 14 pruebas dirigidas y el chequeo de tipos web con API simulada.

## Frente C — guardado incierto en Medicina

Los editores de beneficiarias y niñez mantienen la captura y bloquean el reenvío si falta la confirmación de guardado o la API informa un resultado incierto. La regresión en el editor de beneficiarias simuló ambos códigos y una recarga fallida antes de recuperar la versión vigente. Se comprobó que salió una sola escritura. Pasaron 13 pruebas dirigidas y el chequeo de tipos. La prueba de interfaz usó una API simulada.

## Captura y confirmación de Medicina en Docker — 2026-12-09

- Una cuenta médica asignada creó por HTTP borradores de mujer, adolescente y niñez (201). Cada intento de confirmación con detalle incompleto devolvió 400 y la cuenta de Legal recibió 403 al intentar confirmar.
- Tras guardar el detalle sintético (200), las tres confirmaciones devolvieron 201. PostgreSQL registró el estado CONFIRMADO, la firma de la cuenta médica y la fecha. Los tres registros sintéticos permanecen en el laboratorio. Falta ejecutar el recorrido de captura desde el navegador.

## Historiales de Medicina en Docker — 2026-12-09

- `test/medicina-neon.integration.cjs` admite `NH_MEDICINA_DOCKER_TEST_URL_FILE` con una URL privada limitada a `127.0.0.1:5434/nh_frente_c_demo`. Usa SYN-FI-002 confirmado con niñez vinculada. Se conserva el modo aislado de Neon y la omisión sin configuración.
- Dos ejecuciones aprobaron cursor, separación de la variante infantil, edad e identidad históricas, detalle clínico y capturista para las variantes de mujer, adolescente y niñez. Después de revertir cada transacción, PostgreSQL no conservó sus cabeceras ni detalles. La cobertura pasa por servicio y repositorio.

## Frente C — listados de Medicina compatibles con Neon

- Regresión reproducible en `test/medicina-neon.integration.cjs`. En Neon aislado verificó paginación por cursor a través del servicio, separación de la ficha infantil, edad histórica, detalle clínico y capturista para las tres variantes, y ausencia de cabeceras y detalles de prueba tras el rollback. Para repetirla, compilar la API y ejecutar `node --test test/medicina-neon.integration.cjs` con `NH_MEDICINA_TEST_URL_FILE` apuntando al archivo privado del laboratorio con SYN-FI-004 confirmado, un niño vinculado y la cuenta sintética de coordinación médica.
- Refactor de pruebas: las dos consultas de historial con cursor se ejecutaron en una transacción de solo lectura con un identificador vacío.

Tras retirar los dos bloques de D-27, aprobaron las dos consultas de historial en refactor de pruebas en solo lectura. En Neon aislado, mujer, adolescente y niñez devolvieron la identidad histórica y el detalle clínico sintéticos y se comprobó la reversión. La API compiló y pasaron cinco pruebas de Medicina. La validación se hizo en repositorio. La autorización efectiva de los endpoints sigue pendiente de D-25.

## Frente C — recarga e historiales de Medicina

- Los editores de Medicina de beneficiarias y niñez mantienen el bloqueo hasta recuperar la versión vigente. La regresión de beneficiarias verificó que una consulta fallida conserva el borrador y una posterior lectura correcta lo reemplaza sin repetir la escritura. Pasaron 11 pruebas dirigidas y el chequeo de tipos web.
- En refactor de pruebas, una transacción de solo lectura y un identificador sin registros confirmaron que las dos consultas mínimas de paciente se ejecutan. Los dos historiales fallaron con `42P01` por `new_horizons.datos_generales_atencion`. El reemplazo de ese bloque y el de familiares sigue pendiente de D-27.

## Frente C — recuperación de paternidad en Guardería

La interfaz conserva la captura si se pierde la respuesta de la escritura y exige consultar la paternidad del niño antes de desbloquear el formulario. La prueba simuló un primer fallo de consulta y luego la aparición del registro ya guardado. Se comprobó que la escritura salió una sola vez. Pasaron 55 pruebas de Guardería y el chequeo de tipos. Una prueba con servidor quedó omitida. El alta real sigue pendiente de D-30.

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
- Control integrado antes de esta prueba nueva: inventario de 44 migraciones y cinco pruebas aprobadas, backend 112 aprobadas y ocho omitidas, frontend 284 aprobadas, tres omitidas y una falla conocida del resumen de riesgo de Social (D-25). La compilación se ejecutó por separado y aprobó para API y web.

## Frente C — estados del editor de Guardería

El editor exige los códigos exactos `BORRADOR` para escritura de ficha y `CONFIRMADO` para el enlace de PDF. Dos pruebas comprobaron que estados desconocidos con esos sufijos conservan la lectura de ficha sin ofrecer esas operaciones. Pasaron 53 pruebas de Guardería y el chequeo de tipos. Una prueba con servidor se omitió.

## Frente C — recuperación del borrador de Guardería

El botón de recuperación permanece operativo tras un conflicto de versión. La prueba simuló una lectura fallida que conservó el borrador y el bloqueo, y luego una lectura válida que mostró la ficha vigente sin otra escritura. El editor mantiene montadas las capturas auxiliares durante la consulta de una ficha ya abierta. Pasaron 51 pruebas de Guardería y el chequeo de tipos. Una prueba con servidor quedó omitida.

## Frente C — recuperación del borrador de Legal

Tras un conflicto, el botón de recarga permanece operativo fuera del formulario bloqueado. La prueba simuló una recarga fallida que conservó el texto y el bloqueo, seguida de una lectura exitosa de la versión vigente sin repetir el guardado. Pasaron 38 pruebas de Legal y el chequeo de tipos. Una prueba con servidor quedó omitida.

## Frente C — recuperación del borrador de Trabajo Social

La prueba de React verificó que al fallar la recarga después de un conflicto se conserva el texto local y el guardado sigue bloqueado. Una segunda recarga exitosa reemplazó el borrador con la versión vigente después de la confirmación de la usuaria. La suite de Social registró 23 aprobadas, una omitida y una falla conocida en el resumen de riesgo pendiente de D-25. Aprobó el chequeo de tipos.

## Frente C — estados del editor de Legal

El editor usa los códigos exactos `BORRADOR` y `CONFIRMADO` del catálogo verificado en refactor de pruebas. Las pruebas con códigos desconocidos que comparten esos sufijos comprobaron que el editor conserva la lectura y no ofrece acciones de escritura. Pasaron 38 pruebas de Legal, una se omitió por requerir servidor, y aprobó el chequeo de tipos. La prueba de permisos efectivos y persistencia en Neon sigue pendiente.

## Frente C — estado de ficha en las cargas dirigidas de Documentos

La consulta de solo lectura en refactor de pruebas confirmó los códigos `BORRADOR`, `CONFIRMADO` y `DESCARTADO`, y que la API usa `CONFIRMADO`. React exige ahora el código exacto. Las pruebas para Social y Guardería comprobaron que un valor de prueba con ese sufijo no habilita una carga dirigida. Pasaron 25 pruebas de Documentos y el chequeo de tipos. La persistencia de la carga sigue pendiente de D-29.

## Frente C — recuperación de una anulación sin respuesta

React bloquea nuevas escrituras documentales al perder la confirmación de una anulación. La comprobación consulta la versión exacta y actualiza el listado antes de levantar el bloqueo. La prueba simuló la pérdida de respuesta, un primer fallo de consulta y una segunda consulta que confirmó la anulación ya aplicada, sin repetir la escritura. Pasaron 23 pruebas de Documentos y el chequeo de tipos web. D-25 y D-29 siguen pendientes para verificar con Neon.

## Frente C — doble confirmación de anulación documental

Una prueba de React confirmó dos veces en el mismo ciclo y registró una sola solicitud de anulación al cliente simulado. Pasaron las 22 pruebas dirigidas de Documentos y el chequeo de tipos web. La comprobación del flujo de anulación con persistencia real permanece pendiente de D-25 y D-29.

## Frente C — permisos locales de archivos PDF

La API compiló y aprobó seis pruebas de Documentos. Se verificó con un PDF sintético que la carga conserva los bytes y crea el directorio y el archivo sin acceso para grupo u otros usuarios. La prueba usó almacenamiento temporal y un repositorio simulado. La medida se aplica al crear recursos nuevos. La conciliación del almacenamiento existente y la solución institucional siguen en el alcance de D-03.

## Frente C — corrección de referencias legales en React

La interfaz impide enviar una corrección de una referencia confirmada si elimina el destino o el motivo de la referencia, en concordancia con la validación existente del backend. La prueba de regresión ejercitó el botón y el envío del formulario con un destino compuesto por espacios. Pasaron 36 pruebas de Legal, una que requiere servidor quedó omitida y el chequeo de tipos web aprobó. Los permisos y la persistencia de las correcciones siguen sujetos a D-25.

## Frente C — listados reales de Legal en refactor de pruebas

- La base de refactor resolvió un área por cada tipo (`LEGAL` y `REFERENCIA_LEGAL`) y no tenía fichas de esos tipos para comprobar la edad histórica. En Neon aislado se probaron ambas variantes con borradores sintéticos: la vista `v_identidad_formulario` devolvió edad 25 para una atención inmediatamente anterior al cumpleaños en Guatemala y el área se resolvió por tipo. La reversión comprobó ausencia de los dos borradores.

Se ejecutó `LegalRepository.list` para `LEGAL` y `REFERENCIA_LEGAL` en `nuevos_horizontes_refactor_pruebas_20261207`, en una transacción de solo lectura. Las dos variantes devolvieron `42703` por `form.area_id`. El cotejo de metadatos confirmó que los mapeos de detalle `ficha_legal` y `referencia_legal` no tienen columnas ausentes. La adaptación pendiente está en la cabecera de formulario, incluida la proyección histórica que consume el editor.

## Frente C — contraste con Neon refactor de pruebas

- Base de referencia `nuevos_horizontes_refactor_pruebas_20261207`, esquema `new_horizons`. La sesión se confirmó en solo lectura. El catálogo repitió las incompatibilidades del laboratorio para `beneficiaria.cui`, la cabecera compartida de formularios, los contadores de Psicología y las referencias antiguas de Documentos, Evolución y Paternidad. Los vínculos normalizados de esos módulos están presentes.
- Se observaron el índice parcial de correo activo de 045, la tabla de permiso interno de 046 y su trigger de purga habilitado. No apareció una tabla de historial de migraciones en los esquemas visibles a la cuenta. Los objetos observados acreditan efectos de esquema; falta conciliar nombres y hashes aplicados según D-01.
- `pnpm run check:migrations` aprobó el inventario de 44 migraciones y las cinco pruebas. El verificador registró `NO_VERIFICADO` para la BD porque se ejecutó sin un registro de aplicación.
- En el laboratorio aislado, la prueba reversible previa de responsables de Guardería aprobó edición, conflicto por versión anterior, motivo de auditoría y reversión. Las consultas de esta ronda en refactor no escribieron datos.

## Frente C — escritura de paternidad en Guardería

En una transacción reversible de Neon aislado, el alta por el repositorio devolvió `42703` al escribir `padre_nino.nombre`. La lectura normalizada posterior mantuvo el mismo total. Pasaron ocho pruebas del componente React con API simulada, incluida una que envía un vínculo sin nombre. D-30 registra la diferencia entre D-11 y los requisitos de la identidad normalizada, así como el alcance de una corrección de datos compartidos.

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
- La API pública todavía usa `entrada_evolutiva.formulario_id`, retirado por 040. Quedan pendientes el contrato de filtros y captura, la identidad del actor y la autorización efectiva por expediente y área de D-25. Los rechazos HTTP verifican exclusivamente el requisito de sesión.

## Frente C — persistencia documental en Neon

En la base aislada y en solo lectura se ejecutaron tres consultas del repositorio actual. Contexto falló con `42703` por `f.area_id`, listado por `d.formulario_id` y versiones por `formulario_id`. El catálogo PostgreSQL confirma que `documento_area` requiere `expediente_id` y `area_id`, y que ya no contiene `formulario_id`. La adaptación del contrato público y de la pantalla se registra en D-29.

## Frente C — compatibilidad de Psicología

- Neon aislado, transacción de solo lectura: el listado del repositorio compartido falló en ambas variantes con `42703`, columna `formulario_area.area_id`. Coordinar la adaptación del repositorio compartido con los frentes consumidores antes de certificar las rutas.
- El registro de Psicología de niñez coincide con las columnas de su detalle. El registro de Psicología de mujeres y React aún aceptan los dos contadores que 041 retiró. La vista de la fotografía histórica distingue faltante de cero. La proyección de interfaz queda en D-28.
- Pruebas dirigidas de React y contrato clínico: 16 aprobadas en cinco archivos. Estas pruebas no ejecutan el listado compartido en Neon.

## Frente C — revalidación de Social y Documentos

- Descarga PDF: compilación de API aprobada y cinco pruebas de backend aprobadas. La prueba nueva verifica una sola lectura de metadatos, comprobación del formulario de esa misma lectura, entrega de bytes idénticos y rechazo de un archivo alterado del mismo tamaño. Usa un PDF sintético local y dependencias de persistencia controladas. La autorización efectiva por expediente sigue pendiente de D-25.

- Frontend completo en `67eb54a`: 272 pruebas aprobadas, una fallida y tres omitidas. La falla de Social sigue siendo la ausencia de «Pendiente de catálogo» en el listado. La expectativa sigue activa; su resolución depende del contrato de consulta y proyección de D-25.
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
- Medicina: dos suites y cinco pruebas unitarias aprobadas. Se comprobó la consulta mínima de paciente, pero el listado en Neon todavía falla con `42P01` en el bloque retirado de datos generales. El uso del bloque de familiares retirado también sigue pendiente de D-27.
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
## D.6 — Conciliación de Reportes

El 2026-12-11 pasó `scripts/test-reportes.ps1 -Port 55487` en PostgreSQL 18 local desechable con la matriz vigente. La prueba `test/reportes.integration.cjs` prepara registros sintéticos, ejecuta el SQL del consolidado y compara los listados anual y MINGOB y sus descargas Excel XML. Comprueba el inicio de enero y febrero a medianoche de Guatemala, marzo vacío, borradores y entradas evolutivas excluidos, paginación, valores ausentes y sumas por categoría. También ejecuta `PermisosGuard` con los metadatos reales de los cuatro métodos del controlador. Dirección y Administración general pasan, y Secretaría y el contexto sin identidad reciben denegación. Esta comprobación del guard se ejecuta directamente, sin sesión JWT ni navegador.

## D.5 — Exportación y permisos de listados

En PostgreSQL local desechable se instaló la matriz actualizada y se comprobó que Dirección y Administración general son los dos roles con consulta, impresión y exportación institucional. Con fichas ficticias, el servicio generó Excel XML para ambos listados. Las descargas mensuales conservaron el mes elegido y las anuales incluyeron todas las filas del período con un límite de pantalla de una fila. La suite de Reportes comprobó además la generación de PDF paginado.

## D.4 — Límites de edad y mapeo de acciones

PostgreSQL local ejecutó los 13 rangos de edad del SQL del consolidado contra todas las edades enteras de 0 a 125. Cada edad correspondió a una sola fila, incluidos 5, 6, 10, 11, 60 y 61. También se compararon los códigos del selector de Ficha Inicial con el bloque 17 y se verificó, uno a uno, que las 18 acciones del catálogo y «Otra» llegaran a su fila. El documento de Administración contiene una etiqueta 5–10 que comparte el 5 con 0–5. El cálculo interno vigente conserva 6–10. Las etiquetas propias de MINGOB quedan pendientes de cotejo con su formato.

## D.3 — Datos faltantes, alfabetización, descendencia y gestación

En PostgreSQL 18 desechable se ejecutó la consulta del consolidado con una ficha confirmada con alfabetismo negativo, etnia y nacionalidad ausentes, gestación afirmativa y una hija adulta vinculada activa. La consulta separó el valor negativo de «Sin dato», reflejó las ausencias, incluyó a la hija adulta y contó la gestación. Pasaron las dos pruebas web de Reportes, incluida la presentación independiente de Alfabetización.

## D.2 — Período del consolidado y listados

En PostgreSQL local desechable, con datos ficticios, los listados anual y MINGOB devolvieron el mismo número de registros que el consolidado para enero, febrero y marzo. Se comprobó el ingreso de la ficha en el inicio local de cada mes, la exclusión del borrador y de la entrada evolutiva, el período vacío y la paginación por cursor del período anual. La fecha visible se obtiene de la creación en horario de Guatemala.

## D.1 — Bloque 17 de Reportes

El 2026-12-10 se ejecutó `CONSULTAR_REPORTE_ADMINISTRACION_SQL` contra PostgreSQL 18 local desechable con el manifiesto vigente y datos sintéticos. Enero devolvió una selección de «Orientación» de una Ficha Inicial confirmada creada justo al inicio del mes en horario de Guatemala. Quedaron fuera un borrador con el mismo motivo, una ficha confirmada creada al inicio de febrero y una entrada evolutiva del mismo expediente en enero. La ficha del límite contó en febrero y marzo devolvió cero. Las filas y el total del bloque coincidieron con Motivos de visita, conforme a la fuente provisional de D-14.

## A.1 — acciones de estado en el perfil de Beneficiarias

- `npm --prefix frontend run typecheck`: aprobado.
- `npm --prefix frontend test`: 49 archivos y 287 pruebas aprobadas; 3 archivos y 3 pruebas omitidos.
- `npm --prefix frontend run build`: aprobado.
- `./node_modules/.bin/nest build`: aprobado.
- `./node_modules/.bin/jest --config jest.config.cjs --runInBand src/modules/beneficiarias/actor-controlador.spec.ts src/modules/seguridad/testing/seguridad-http.spec.ts`: 42 pruebas aprobadas; comprueba el actor, las rutas de estado y las capacidades requeridas en el límite HTTP.
- `node --test test/admision-consolidada.integration.cjs`: 4 pruebas aprobadas en PostgreSQL desechable con el esquema migrado. La prueba A.1 inactiva y reactiva el expediente, verifica el incremento de versión, rechaza una versión obsoleta y comprueba que la ficha y las entradas históricas permanecen y que ambos motivos quedan auditados.
- `git diff --check`: aprobado.
- La prueba de perfil cubre inactivación y reactivación con motivo y versión, y oculta ambas acciones sin la capacidad correspondiente. `npm --prefix frontend run check` no pudo ejecutar su envoltorio porque éste requiere `pnpm`, que no está disponible en este entorno; sus tres verificaciones se ejecutaron por separado.
- No se ejecutó el recorrido de estos controles desde React por HTTP/MCP ni contra la base local `nh_pruebasrutas`. La prueba del repositorio en PostgreSQL desechable no acredita el contrato HTTP/UI ni cierra A.1.

## Captura backend previa a confirmación integral — 2026-12-08

- API compilada. `pnpm run check`: inventario de 48 migraciones y cinco pruebas del inventario aprobados; tipos frontend correctos; backend con 121 pruebas aprobadas y ocho omitidas. El control global termina por los mismos 23 fallos frontend de la línea base: Legal 13, Social cinco y Guardería cinco; 248 frontend aprobadas y tres omitidas. No alcanza su etapa final de build y no se modificó frontend.
- `node --test test/admision-consolidada.integration.cjs`: aprobado fuera del sandbox contra PostgreSQL 16 desechable, con el plan limpio completo de 46 scripts hasta 050. No se ejecutan escrituras en ambientes compartidos.
- Cobertura ampliada: etiquetas/IDs demográficos y sus conflictos, detalles Otra/Otros y sustitución, booleanos del contrato, edición parcial laboral, conservación de narrativas omitidas, duración y vínculo de riesgo con sus detalles, cierre canónico y alias, seguimiento JSONB, entrevistadora desde cuenta creadora y reapertura de pasaporte.
- Hijas e hijos: alta y edición por la página Familia, versión propia y rollback de la edición del agresor si la versión de la hija está desactualizada. Dos guardados concurrentes de la misma ficha/version producen un éxito y un conflicto, sin mezclar escrituras.
- Auditoría: se verifica la conservación del texto anterior/nuevo del seguimiento y actor/motivo. Campos desconocidos y narrativas contradictorias se rechazan sin cambiar perfil ni versión. También permanecen los escenarios anteriores de identidad, categorías, discapacidad, acompañante, violencia, objetos, referencias, apoyo de fecha única y descarte.
- Límites: no acredita confirmación integral, todas las variantes históricas, permisos por caso, HTTP/React ni actor automático de Seguridad. 047–050 no se aplicaron a la base compartida. El primer intento restringido falló sin un diagnóstico útil en su salida; la repetición autorizada fuera del sandbox terminó correctamente. Durante la ampliación se corrigió una aserción que presuponía el orden de IDs del catálogo; la comprobación final valida las cuatro opciones sin asignarles un orden de negocio.

## Identificación catalogada y categorías residenciales — 2026-12-08

- API compilada; ensayo PostgreSQL 16 desechable con esquema completo aprobado para guardar/reabrir idioma, estado migratorio y nacionalidad declarada, más colonia, barrio popular, asentamiento y zona por separado.
- Las categorías se guardan en residencia y fotografía dentro de la transacción de página. No se verificaron aún todas las variantes históricas ni la confirmación integral. La interfaz no fue modificada.

## Agresores y referencias — 2026-12-08

- API compilada; seis suites de Beneficiarias/Ficha Inicial con 33 pruebas unitarias aprobadas. Ensayo PostgreSQL 16 desechable completo aprobado.
- Agresor: alta con DPI sintético, parentesco y horario, reapertura y edición de la fotografía. Se comprobó que el nombre de la identidad compartida no cambia al editar el nombre declarado en la atención. El contrato vigente captura una persona; no se elige arbitrariamente un vínculo cuando hay varios activos.
- Referencias: origen, destino interno y externo guardados/reabiertos. Al retirar el destino externo permanece su fila inactiva y la respuesta de ausencia se actualiza dentro de la misma transacción.
- No se probaron todas las variantes de documento, identidades coincidentes, fechas/horarios inválidos ni concurrencia; tampoco la confirmación integral. No se alteraron datos compartidos ni se aplicaron migraciones a Neon.

## Discapacidad, situación socioeconómica y acompañante — 2026-12-08

- API compilada y ensayo PostgreSQL 16 desechable con esquema completo aprobado: guarda y reabre la situación socioeconómica, discapacidad Otra con detalle y acompañante con parentesco/DPI sintéticos.
- Se usan relaciones auditadas y se conservan selecciones anteriores inactivas. No se acredita con este ensayo el cambio de selección ni todas las variantes de parentesco/identidad.
- Agresores y referencias siguen pendientes; confirmación integral excluida de esta entrega por petición del usuario.

## Violencia, objetos y factores estructurados — 2026-12-08

- API compilada y ensayo PostgreSQL 16 completo aprobado: guardado y reapertura de tipo de violencia con detalle Otra, objeto de agresión y factor de riesgo con detalle Otra situación.
- Las relaciones conservan filas históricas inactivas y detalles auditados. No se comprobó todavía todo el conjunto de relaciones ni la confirmación integral.

## Motivo de consulta estructurado — 2026-12-08

- Compilación API y ensayo PostgreSQL 16 desechable con esquema completo aprobados. Se verificó guardar y reabrir un motivo con su relato y sustituirlo conservando el vínculo anterior inactivo.
- Esta prueba usa repositorios y actor sintético; no acredita autorización de usuario ni el resto de relaciones y confirmación.

## Lectura de fotografía histórica — 2026-12-08

- API compilada; ensayo en PostgreSQL 16 desechable con migraciones completas aprobado. Para una ficha confirmada preparada con triggers suspendidos exclusivamente en el ensayo, cambiar el nombre del perfil no altera el nombre leído de la fotografía de atención. El ensayo no prueba el proceso de confirmación ni todos los campos históricos.

## Exclusión de semanas de gestación — 2026-12-08

- Decisión D-20: no capturar semanas de gestación en Ficha Inicial. Prueba unitaria verifica que el backend rechaza el campo antes de persistir; suite de servicio con 15 pruebas aprobadas.
- La configuración de interfaz de Admisión todavía presenta el campo; su adaptación está fuera del alcance backend solicitado. No se cambiaron Psicología ni datos históricos.

## Datos de residencia y salud — 2026-12-08

- Compilación API y ensayo de repositorios PostgreSQL 16 desechable aprobados. Se verificó guardar y reabrir teléfono de casa y teléfonos de persona enlace, y la condición de lactancia.
- No se probaron todas las relaciones ni la confirmación completa. D-20 registra el campo de semanas sin estructura aprobada.

## Apoyo previo: fecha única — 2026-12-08

- API compilada, 23 pruebas unitarias de Ficha Inicial aprobadas e inventario de 46 migraciones verificado.
- PostgreSQL 16 desechable con plan completo hasta 048: guardado y reapertura de apoyo con una fecha y respuesta negativa de denuncia comprobados; `fecha_fin` permaneció nula. Se conserva como fecha civil sin conversión horaria.
- El ensayo no comprueba todavía la confirmación integral ni datos históricos con `fecha_fin`; no se ejecutó la 048 en base compartida.

## Sectorización de Ficha Inicial — 2026-12-08

- Compilación API y 32 pruebas unitarias de Beneficiarias/Ficha Inicial aprobadas; ensayo de repositorios con PostgreSQL 16 y esquema completo aprobado tras extraer el adaptador estructurado.
- La prueba comprueba los recorridos ya implementados, incluidos guardado y rollback de página; no acredita las relaciones pendientes ni una confirmación integral. Sin escrituras compartidas.

## Reapertura de riesgo estructurado — 2026-12-08

- API compilada y ensayo de Admisión contra PostgreSQL 16 desechable aprobado. Se comprobó que la lectura reconstruye la respuesta y los dos detalles de agresión a familiares guardados en la cabecera de la ficha correcta.
- El ensayo no acredita las demás relaciones estructuradas ni la confirmación integral, que continúan pendientes.

## Relación de agresión a familiares — 2026-12-07

- La página de riesgo guarda la respuesta y detalles de agresión a familiares en la cabecera estructurada auditada. PostgreSQL 16 desechable con el esquema completo verificó la escritura; compilación API aprobada.
- Falta adaptar y probar el resto de relaciones y la confirmación integral. La prueba no acredita esos flujos.

## Fotografía de datos generales y residencia — 2026-12-07

- API compilada y ensayo de Admisión con PostgreSQL 16 desechable aprobado. El guardado de datos generales copia las claves y alfabetismo a la fotografía; el caso de prueba verifica explícitamente que `false` no se pierde. La ubicación de residencia se copia desde su fila normalizada en la misma transacción.
- La prueba no cubre todavía todas las páginas, ni confirmación completa, ni descarte automático, ni acceso por identidad. No se aplicaron escrituras a la base compartida.

## Fotografía inicial de Admisión — 2026-12-07

- API compilada; 32 pruebas unitarias de Beneficiarias y Ficha Inicial aprobadas.
- Ensayo `test/admision-consolidada.integration.cjs` aprobado en PostgreSQL 16 desechable con esquema completo: el alta con pasaporte crea en la misma transacción una fotografía con nombre y documento; una edición de identificación actualiza el nombre de la fotografía; el descarte y rollback continúan pasando.
- La fotografía todavía no integra todos los campos, relaciones estructuradas ni la confirmación completa. El ensayo no acredita autorización definitiva ni aplica migraciones a una base compartida.

## Repositorios de Admisión con esquema completo — 2026-12-07

- `test/admision-consolidada.integration.cjs`: aprobado en PostgreSQL 16 desechable, con dos esquemas base, fixture técnico de actor, plan limpio completo hasta 047 y semilla sintética. Verifica paginación, búsqueda por DPI, residencia/geografía, consulta de ficha, alta con pasaporte y descarte físico. También comprueba edición de identidad y rollback del cambio del perfil cuando falla un hijo dentro de la página.
- La prueba usa los repositorios compilados; no es una prueba HTTP ni acredita autorización, confirmación completa, fotografía histórica o la captura de todas las relaciones.
- API compilada. `pnpm run check` fuera del sandbox: inventario y tipos frontend aprobados; backend con 120 pruebas aprobadas y 8 omitidas. Frontend: 248 aprobadas, 23 fallidas y 3 omitidas, en Legal (13), Social (5) y Guardería (5), coincidiendo en distribución con la línea base. El control global termina con error y no llega a su etapa final de build. No se modificó frontend.
- En el primer intento dentro del sandbox, ocho pruebas HTTP fallaron por `listen EPERM`; la repetición con permisos de escucha local resolvió esos errores de entorno.
- Descarte manual: el DTO admite omitir motivo y el servicio aporta el motivo técnico de auditoría; prueba unitaria aprobada. El proveedor automático queda sin registrar hasta integrar el actor autorizado de D-16; no se ha habilitado ni probado descarte automático.
- No se realizaron escrituras en Neon durante estas verificaciones ni se desplegó la migración 047.

## Residencia consolidada de Beneficiarias — 2026-12-07

- API compilada; seis suites de Beneficiarias/Ficha Inicial y 31 pruebas unitarias aprobadas. `git diff --check` sin incidencias.
- Prueba del repositorio verifica la reactivación de una categoría, la conservación inactiva de otra omitida y el uso del manager transaccional; no hay borrado ni uso de `area_residencial_id` en las escrituras comprobadas.
- La lectura agrega las categorías activas mediante JSONB y resuelve la jerarquía geográfica institucional. Falta ejecutar estas consultas contra PostgreSQL completo; esta evidencia no acredita alta o edición integral ni los pendientes de Ficha Inicial.

## DPI único por beneficiaria — 2026-12-07

- Migración 047 y manifiesto preparados conforme a D-17; scripts anteriores sin modificaciones. El inventario valida 45 migraciones y el plan limpio contiene 43 aplicables.
- Cuatro pruebas unitarias de documentos aprobadas: incluye rechazo del segundo DPI sin escritura y conservación del documento repetido sin cambiar su versión.
- PostgreSQL 16 Alpine desechable, sin red y con tabla mínima: se aplicó 047; se comprobó el rechazo de otro DPI y de convertir un pasaporte en segundo DPI, conservando dos pasaportes, el DPI de otra beneficiaria y la corrección del documento existente. Prueba reproducible: `node --test test/dpi-unico.integration.cjs` (requiere Docker).
- Este ensayo comprueba el índice de unicidad, no el recorrido completo de Admisión ni la auditoría del esquema integral. No se aplicó 047 a Neon ni a otra base compartida.

## Backend de Admisión: avance parcial — 2026-12-07

- Verificación posterior: API compilada y cinco suites de Beneficiarias/Ficha Inicial con 29 pruebas unitarias aprobadas. Incluye rechazo de varias selecciones de catálogo antes de persistir.
- La integración parcial de documentos en Beneficiarias aún no se probó con PostgreSQL. No extrapolar las pruebas de servicios simulados al SQL de alta, búsqueda o corrección.

- Compilación API aprobada tras incorporar entidad y repositorio de documentos de identidad.
- Tres pruebas unitarias de documentos aprobadas: reutilización de documento sin alterar versión, escritura con el manager recibido y ausencia de consulta para una página vacía.
- Prueba unitaria del retorno de descarte aprobada; no vuelve a consultar la fila que elimina la 046. Doce pruebas del servicio Ficha Inicial aprobadas en la verificación anterior de este trabajo.
- El guardado de página revierte mediante excepción los conflictos infantiles detectados después de escrituras; falta probar esa atomicidad con PostgreSQL real.
- Estas pruebas usan objetos simulados. La integración de documentos en los flujos, el recorrido HTTP/PostgreSQL, la fotografía y el descarte automático siguen pendientes. No se ejecutaron escrituras compartidas ni se acredita el cierre del bloque A.

## Backend: expiración de borradores y guard global — 2026-12-08

- `./node_modules/.bin/nest build`: aprobado.
- `./node_modules/.bin/jest --config jest.config.cjs --runInBand`: 43 suites aprobadas y 3 omitidas; 216 pruebas aprobadas y 8 omitidas. Se añadió cobertura para propagar errores transaccionales en el descarte automático de borradores de formularios de área y Ficha Inicial. Los errores de las ejecuciones periódicas se registran en el logger.
- `node --test test/arquitectura-modulos.unit.cjs test/albergue-arquitectura.unit.cjs`: 6 pruebas aprobadas. La verificación de autenticación confirma el registro de `JwtAuthGuard` mediante `APP_GUARD` y la carga de `SeguridadModule` desde `DomainModule`.
- `git diff --check`: aprobado. No se ejecutaron escrituras en PostgreSQL; el actor técnico para procesos automáticos y el registro del proveedor de descarte de Ficha Inicial siguen sujetos a las decisiones pendientes. ESLint no se ejecutó porque el repositorio no tiene configuración `eslint.config.*`.

## B.1 — Rutas y capacidades declaradas, 2026-12-08

El inventario inicial se extrajo del AST de TypeScript. Las rutas de la tabla omiten el prefijo global `/api`. El inventario de Swagger se genera en cada arranque desde los mismos controladores y metadatos de autorización que usa el servidor.

### Inventario ejecutable de Swagger

- Swagger UI está en `http://127.0.0.1:3000/api/docs` y el contrato OpenAPI en `http://127.0.0.1:3000/api/docs-json`. Ambos usan el puerto configurado para la API. Se verificaron 101 operaciones en 17 grupos, con 5 públicas y 96 que requieren JWT. Entre estas últimas, 29 están denegadas por defecto porque carecen de una política declarada. La descripción de cada operación señala la capacidad explícita, si corresponde, o el tipo de acceso que declara el controlador.
- Preparar la base desechable con el manifiesto, datos y cuentas sintéticas. Configurar `DATABASE_*`, `JWT_SECRET` y `AUTH_HMAC_SECRET` conforme a `.env.example`. Arrancar la API con `pnpm run dev:api`. En Swagger, ejecutar `POST /api/seguridad/login` con `nombre_usuario` y `contrasena`. Pegar sólo el valor de `access_token` en **Authorize**. Cambiar ese valor al repetir una prueba con otra cuenta.
- Para una primera prueba de acceso, ejecutar `GET /api/seguridad/perfil` y `GET /api/seguridad/capacidades`. Luego probar `GET /api/v1/beneficiarias`, `POST /api/v1/fichas-iniciales`, `PATCH /api/v1/fichas-iniciales/{id}/paginas/{pagina}` y `POST /api/v1/fichas-iniciales/{id}/confirmar` con la cuenta habilitada. Usar los identificadores que devuelve la API. Probar en el mismo expediente `GET /api/v1/beneficiarias/{id}/formularios-area`, `GET /api/v1/formularios-area/{id}` y `GET /api/v1/documentos/{id}/archivo` con las cuentas de área, Coordinación y área ajena. Para PDF, Swagger muestra el campo multipart `archivo` en la operación de carga.
- Registrar por operación el método, la ruta, el rol, el caso esperado, el estado HTTP y el resultado. Repetir sin token, con una cuenta sin capacidad y, cuando aplique, con expediente ajeno o asignación vencida. Un 404 puede corresponder a una denegación que oculta el recurso.
- La interfaz y el JSON respondieron 200 en HTTP local con los controladores reales y la persistencia reemplazada para el ensayo. Se verificaron el esquema JWT, el cuerpo de ingreso y renovación, el selector de PDF y los metadatos de acceso. `pnpm run check` pasó con 211 pruebas de backend, 278 de frontend y ambas compilaciones. Las operaciones de negocio quedan para la prueba con la base desechable.

### Servidor MCP de pruebas locales

- Desde la raíz del repositorio, iniciar la API con `pnpm run dev:api` tras cargar las migraciones y las semillas en PostgreSQL local desechable. Usar Node.js 24 y guardar el lote privado fuera del repositorio. Configurar `NH_MCP_CREDENCIALES` con la ruta absoluta del lote generado para esa base.
- El cliente MCP inicia `node --env-file=.env scripts/mcp-pruebas-api/servidor.mjs` desde la raíz mediante `stdio`. El servidor consulta `127.0.0.1` en el `PORT` del entorno. `NH_MCP_PORT` permite seleccionar otro puerto local. `NH_MCP_BENEFICIARIA_ID` y `NH_MCP_DOCUMENTO_ID` seleccionan la beneficiaria y el PDF sintéticos y usan `1` por defecto.
- Un cliente del SDK MCP verificó las tres herramientas contra Nest y PostgreSQL local. Swagger devolvió 101 operaciones. Newman aprobó 11 comprobaciones en cinco escenarios y nueve operaciones distintas. Quedaron 92 operaciones sin escenario; el inventario se calcula en cada consulta y las ejecuciones se contabilizan durante la sesión MCP.
- Se verificaron lectura de Admisión, listado y detalle de una ficha confirmada de Medicina para Coordinación, denegación del detalle a Psicología, PDF válido para Dirección y denegación a Psicología, exigencia de sesión en Beneficiarias, catálogo denegado por defecto y errores de formato en las dos fechas del alta. Se cerraron las sesiones sintéticas y el MCP rechazó un nombre de escenario desconocido.

#### Matriz de cobertura de D-24

Ejecutar los casos en cada área que registra fichas. Preparar al menos dos fichas confirmadas por cuentas trabajadoras distintas, una de ellas en un expediente sin asignación personal a Coordinación. Incluir una ficha confirmada de otra área, un borrador y suficientes registros para paginar.

| Caso | Resultado esperado |
| --- | --- |
| Coordinación lista fichas de su área | Aparecen las dos fichas confirmadas, con independencia de la cuenta capturista y de la asignación personal a Coordinación. |
| Coordinación abre el detalle de cada ficha del listado | Ambos detalles se pueden consultar con el rol vigente del área. |
| Coordinación consulta fichas de otra área | El listado omite la ficha ajena y el detalle directo aplica la denegación establecida por su ruta. |
| Coordinación consulta un borrador | El borrador conserva su política propia. D-24 por sí sola no concede acceso al borrador. |
| Coordinación recorre varias páginas | Los resultados y el total corresponden a las fichas visibles. Cada ficha elegible aparece una sola vez. |

El escenario `ficha_por_area` conserva la comprobación inicial de Medicina. `coordinacion_fichas` aplica la matriz a los nueve tipos sobre la semilla 006.

#### Catálogo previsto para `ejecutar_escenario`

Cada bloque tiene un conjunto principal de operaciones. Un paso puede usar una operación de otro bloque como preparación o para verificar un efecto, sin sumarla dos veces. Los cinco escenarios iniciales se conservan como comprobación de regresión.

**Implementación del 2026-12-09.** Se registraron `coordinacion_fichas`, `guarderia_historial`, `trabajo_social_fichas`, `rutas_cerradas`, `sesion_y_capacidades`, `catalogos_admision`, `documentos_lectura` y `legal_consultas`. `legal_consultas` ejecuta las lecturas del bloque de Legal y la creación de la derivación sigue pendiente. `sesion_y_capacidades` comprueba apertura, renovación, cierre y rechazo posterior, y el escenario de asignaciones probará las variaciones de vigencia de las capacidades. La validación de vigencia se mantiene pendiente en ese bloque.

- Ejecutar `coordinacion_fichas` con `variante: "todas"` para comprobar las cinco áreas en una sola invocación, o indicar `medicina`, `psicologia`, `legal`, `trabajo_social` o `guarderia`. El MCP toma de PostgreSQL local los identificadores y estados del expediente sintético en una conexión de solo lectura. Si la semilla carece de una segunda autoría, un borrador ajeno o una confirmada para un tipo, indica el paso omitido y su motivo.
- Ejecutar `rutas_cerradas` con `variante: "todas"` para comprobar el inventario completo con una sola sesión autenticada, o indicar el módulo. Para las mutaciones se envía un cuerpo vacío porque esta prueba verifica la barrera del guard. Las variantes con cuerpos válidos y contraste de persistencia siguen pendientes. Si cambió la declaración en Swagger, el MCP señala la diferencia y detiene esa solicitud.
- `ver_cobertura` presenta las variantes disponibles y cuenta aprobaciones, fallos y omisiones por sesión MCP. Las operaciones con una comprobación ejecutada se cuentan una sola vez. Una comprobación parcial u omitida mantiene pendiente el caso correspondiente.
- La corrida completa del catálogo implementado, con SDK MCP, Newman, Nest y PostgreSQL local, dejó 130 comprobaciones aprobadas, cero fallidas y 41 omitidas. Se definieron casos para 55 operaciones y se ejecutaron solicitudes sobre 53. Pasaron las 58 comprobaciones de guard de las 29 rutas cerradas, 32 de Coordinación, las lecturas previstas de Legal con fixture disponible y los cinco escenarios iniciales. Se cerraron todas las sesiones abiertas por la corrida.
- Antes de la semilla 006, quedaron 37 omisiones en Coordinación por falta de fichas confirmadas por tipo, segundas autorías, borradores ajenos, otra página o expedientes sin asignación. Legal dejó cuatro omisiones por falta de una referencia legal confirmada. Las corridas demasiado seguidas pueden alcanzar el límite de autenticación y el MCP informa ese bloqueo como omisión.

| Escenario | Operaciones principales | Preparación y comprobaciones |
| --- | ---: | --- |
| `coordinacion_fichas` | 2 | Listado y detalle comunes. Ejecutar por tipo confirmado de Medicina, Psicología, Legal, Trabajo Social y Guardería. Preparar dos autorías y un expediente sin asignación personal a Coordinación. Validar las dos fichas, paginación, área ajena y política independiente de borradores. |
| `guarderia_historial` | 2 | Selector e historial. Usar un niño con ficha confirmada y comparar Coordinación con y sin la referencia y asignación requeridas para inscribir. Comprobar `puedeInscribir`, vistas autorizadas, totales y caso ajeno. |
| `legal_consultas_y_derivacion` | 5 | Tres consultas habilitadas y destinos y creación de derivación. Comprobar listado D-24, detalle de referencia, destino admitido, caso permitido, actor y denegaciones de ámbito. Ejecutar las consultas por separado de la derivación. |
| `trabajo_social_fichas` | 1 | Listado específico con varias fichas confirmadas, cuenta de Coordinación y otra de área ajena. Comprobar D-24, filtro y total. |
| `rutas_cerradas` | 29 | Variantes por módulo. Enviar los casos válidos preparados a las rutas explícitamente catalogadas en cierre. Comprobar 401 sin sesión, 403 con sesión y preservación del estado en mutaciones. |
| `sesion_y_capacidades` | 5 | Inicio, renovación, perfil, capacidades y cierre. Usar cuentas sintéticas y comprobar identidad, sesión activa, vigencia de asignaciones y rechazo posterior al cierre. |
| `correo_y_recuperacion` | 4 | Solicitud y confirmación de correo, solicitud y restablecimiento de contraseña. Requiere un buzón local y una cuenta secundaria. Comprobar recepción, vigencia y uso único según contrato. |
| `permisos_rutas_prueba` | 4 | Las cuatro rutas de prueba de Seguridad. Comparar capacidad administrativa, expediente completo y ámbito médico o psicológico con una cuenta habilitada y otra sin el ámbito requerido. |
| `cuentas_laboratorio` | 4 | Crear, desactivar, reactivar y cambiar contraseña con cuentas secundarias. Comprobar estados, ingreso posterior y auditoría aplicable. |
| `asignaciones_vigentes` | 2 | Crear y revocar asignación. Verificar que las capacidades cambian según vigencia, ámbito y revocación y que se registra el actor. |
| `beneficiarias_perfil` | 5 | Listado, coincidencias y detalle. Usar variantes independientes para inactivación y restauración. Comprobar proyección, paginación, estado persistido y actor. |
| `catalogos_admision` | 4 | Países, departamentos, municipios y catálogo por tipo. Comprobar relaciones geográficas, tipos permitidos y cuenta sin el permiso de alta. |
| `ficha_inicial_ciclo` | 7 | Alta, listado, detalle, narrativas, guardado de página, confirmación y descarte. Usar expedientes independientes para confirmar y descartar. Comprobar autoría, reapertura, errores de validación, proyección y firma. |
| `documentos_lectura` | 5 | Listado, contexto, metadatos, versiones y archivo. Usar un PDF de área y caso conocidos. Comparar Dirección, cuenta autorizada del área y cuenta de otra área. Verificar paginación, MIME y huella del PDF. |
| `documentos_carga_anulacion` | 2 | Cargar PDF sintético y anular con los roles correspondientes. Verificar versión, vínculo y auditoría. Probar documento inválido y alcance no autorizado. |
| `consulta_infantil` | 2 | Listado infantil y detalle directo. Variar referencia, asignación, vigencia y pertenencia al expediente. |
| `formularios_area_ciclo` | 4 | Crear, editar, confirmar y descartar con variantes por tipo admitido. Comprobar caso, autoría, contenido completo, versión cuando corresponda y firma. Usar un borrador distinto para cada transición terminal. |
| `guarderia_responsables` | 3 | Listar, crear y editar. Comparar proyección mínima de trabajadora con gestión por Coordinación. Probar ficha ajena, asignación vencida y edición sobre ficha confirmada. |
| `guarderia_padres` | 3 | Listar, crear y editar el vínculo en el expediente y niño correctos. Comprobar referencia, asignación, versión y que el vínculo conserva el alcance definido en el contrato. |
| `correccion_autorizada` | 3 | Solicitar, aprobar y revocar una corrección. Usar guardado como verificación de la autorización personal y de su revocación. Conservar la firma original. |
| `albergue_egreso` | 1 | Egreso con Coordinación asignada y estancia abierta sin salida pendiente. Contrastar con personal asignado y coordinación sin asignación vigente. Comprobar que se registra un único evento con el actor correcto. |
| `reportes_y_categorias` | 4 | Consultar reporte y listados y consultar y editar «Otros» con capacidades independientes. Validar filtros, totales y etiquetas. Reservar una variante con datos desechables para editar. |
| **Total** | **101** | El detalle por método y ruta está en el plan de escenarios por endpoint. |

**Contrato previsto de ejecución**

- Mantener `listar_operaciones`, `ejecutar_escenario` y `ver_cobertura`. `ejecutar_escenario` recibirá el identificador del catálogo y, donde aplique, una variante enumerada por área, tipo o módulo. El servidor resolverá roles, rutas, parámetros y cuerpos desde las definiciones versionadas y los datos de laboratorio.
- Cada paso declarará caso, método y ruta de Swagger, cuenta sintética o ausencia de sesión, datos iniciales, HTTP y código esperados y comprobaciones del cuerpo o del estado posterior. Los pasos dependientes tomarán los IDs de respuestas anteriores o de fixtures declarados y se marcarán omitidos con causa si falla su requisito. Los casos independientes del bloque podrán continuar.
- Las variantes de escritura usarán expedientes, documentos y cuentas reservados para la corrida. Los escenarios que cambian contraseñas o consumen tokens usarán cuentas secundarias y un buzón local. Los cierres de sesión se intentarán aunque falle una comprobación y su resultado se registrará por separado.
- Por paso se devolverán identificadores de escenario y caso, rol, operación, resultado esperado y observado, comprobaciones fallidas e identificador de solicitud cuando exista. `ver_cobertura` distinguirá operación sin escenario, planificada, implementada y ejecutada, con resultados aprobados, fallidos u omitidos por caso. El cierre de una operación exige que pasen todas sus variantes aplicables. Los resultados excluirán credenciales, JWT, cuerpos clínicos y contenido de archivos.

**Cobertura de Coordinación por área**

`coordinacion_fichas` extiende la prueba inicial de Medicina a los nueve tipos en las cinco áreas. Los listados específicos de Legal y Trabajo Social y el historial de Guardería se ejecutan en escenarios propios. Los ciclos de escritura y el resto de Seguridad mantienen sus verificaciones en el catálogo.

### Datos de laboratorio para las rutas B.1

- Se cargó `nh_pruebasrutas` en PostgreSQL local con 22 usuarios de los roles aprobados, cinco expedientes sintéticos, dos fichas iniciales confirmadas, nueve fichas de área (seis confirmadas) y un PDF médico. La repetición conservó el lote de usuarios y contraseñas. Antes de la prueba HTTP había filas en 90 de las 96 tablas. Las seis vacías correspondían a operación interna, sesiones, limitación de solicitudes, intentos de inicio de sesión, verificación de correo y recuperación.
- Se comprobaron por HTTP cinco inicios de sesión, lectura de ficha médica confirmada por Coordinación sin asignación al caso, 404 para Psicología al abrir el mismo identificador y descarga por Dirección con SHA-256 correcto. La beneficiaria, la Ficha Inicial, el expediente y el PDF del escenario tienen identificador `1` en esta base local.
- El 2026-12-09 se aplicó `006_coordinacion_d24_laboratorio.sql` en `nh_pruebasrutas` mediante `--solo-d24`. Agregó 19 fichas, de las cuales 13 quedaron confirmadas y firmadas y seis en borrador. Se registró la auditoría de creación de las 19, cinco cuentas secundarias de autoría y tres niños sintéticos de Guardería. La repetición conservó los mismos identificadores y totales. El expediente `SYN-FI-002` aporta la ficha de control sin asignación a Coordinación de Guardería.
- `coordinacion_fichas` en la variante `todas` pasó 72 comprobaciones de los nueve tipos, con cero fallidas y cero omitidas. Se verificaron el cursor de segunda página, las dos autorías, el detalle sin asignación, la exclusión de área ajena y el borrador de otra cuenta. Se cerraron las sesiones sintéticas.
- La misma corrida pasó también `guarderia_historial` (5), `legal_consultas` (8) y `trabajo_social_fichas` (2). Guardería mostró el historial confirmado del expediente sin asignación y deshabilitó la inscripción. Legal verificó el detalle de la referencia confirmada y la denegación fuera del área. El total de Newman fue de 87 comprobaciones aprobadas, cero fallidas y cero omitidas.

### Ejemplos de alta de Ficha Inicial en Swagger

- El contrato OpenAPI ofrece un ejemplo sintético sin documento y otro con DPI/CUI ficticio. Ambos usan fechas `AAAA-MM-DD` e identificadores del catálogo de Guatemala y Quetzaltenango. El ensayo de Admisión extrajo los dos ejemplos de Swagger, los pasó por la validación de la API y creó dos borradores en PostgreSQL desechable.
- Pasaron 19 pruebas de DTO, controlador y servicio. Se comprobaron el rechazo de fechas con formato día-mes-año o con hora y el rechazo de identificadores fuera del rango de PostgreSQL.

### Continuidad local de Admisión y Guardería

- `pnpm run check` pasó con Node.js 24. Se aprobaron 5 verificaciones del manifiesto, 211 pruebas de backend y 277 de frontend, además de la comprobación de tipos y ambas compilaciones. Quedaron omitidas 8 pruebas de backend y 3 de frontend.
- Node.js 24 y PostgreSQL 16 desechable con el manifiesto de instalación y las semillas 001–003. El ensayo versionado de Admisión pasó el guardado y la reapertura de los datos demográficos. El escenario de áreas parte de una Ficha Inicial histórica preparada como fixture y comprueba la regla de autorización con la matriz institucional.
- Guardería permitió a Coordinación crear, reabrir, editar, confirmar con firma de la cuenta y descartar un borrador propio. La reapertura y la confirmación exigieron referencia y asignación. Se verificó la denegación de creación a una trabajadora, una cuenta de Legal y una coordinación con asignación vencida. Legal pudo crear en su propio ámbito.
- Responsables de Guardería devolvió nombre, DPI/CUI y parentesco para una trabajadora asignada a un caso con ficha confirmada. PostgreSQL verificó la denegación con asignación vencida o área ajena y la disponibilidad del teléfono para Coordinación asignada. Esta evidencia reemplaza la proyección para trabajadora descrita en el ensayo anterior de esta sección.
- El ensayo usa servicios y repositorios con datos sintéticos. B.1 conserva su verificación HTTP pendiente para las demás operaciones del inventario.

### D-24 — Consulta de fichas confirmadas del área

- PostgreSQL desechable con la matriz aprobada comprobó que las coordinaciones sin asignación al caso reciben en sus listados y detalles las fichas confirmadas de su área. El ensayo incluyó las variantes de Medicina, Psicología, Legal, Trabajo Social y Guardería y verificó que Albergue queda fuera de los formularios de las demás áreas. Los borradores ajenos permanecen excluidos. Se comprobaron la paginación y el total de Guardería.
- La prueba HTTP usó JWT, sesiones y permisos reales. Guardería devolvió 200 a la coordinación del área para historial y detalle directo, 401 sin sesión y 404 a la cuenta de Legal. El selector devolvió a Coordinación sin asignación únicamente el historial confirmado, con la identidad declarada en la ficha y la inscripción deshabilitada en ese caso.
- `pnpm run check` pasó con 211 pruebas de backend, 277 de frontend y ambas compilaciones. La suite web se repitió con la prueba de paginación médica con catálogo de captura restringido y pasó con 278 pruebas.

### Revalidación para el traspaso

El 2026-12-08 se ejecutó el arnés en PostgreSQL 18 local, puerto 55469, con `B1_TEST_MATRIZ=1`. La instalación del manifiesto y el ensayo base avanzaron. La rama completa se detuvo en el guardado de Datos generales de Ficha Inicial. Se obtuvo `RELACION_INCOMPATIBLE` porque `ck_secciones_solo_narrativa` rechazó el JSON de `datos-generales` con `estadoCivilDeclarado`, `nivelEscolaridadDeclarado`, `ocupacionDeclarada` y `etniaDeclarada`. El fallo es reproducible en `verificar-b1.cjs`, en el primer guardado de `datos-salud` del bloque de matriz. El código ya escribe datos canónicos de la ficha y la fotografía, pero debe retirar esos campos de la carga narrativa y reconstruir sus etiquetas al leer el borrador.

Algunas ejecuciones previas del arnés completaron el escenario base sin activar el bloque de matriz. Por tanto, los resultados históricos reseñados abajo que dependan de ese bloque quedan por revalidar en el estado actual. La última corrida completa no alcanzó las aserciones posteriores de selecciones, Guardería, Medicina, Psicología, correcciones ni las demás políticas de caso. Los resultados web y de compilación se documentan por separado.

### Verificación de los cambios de autorización de B.1

- Compilación TypeScript correcta. Jest del backend, con conexión HTTP por loopback: 200 pruebas aprobadas y 8 omitidas. Las rutas con capacidad incorporadas se probaron sin sesión, con sesión sin capacidad y con capacidad, usando servicios simulados.
- PostgreSQL 18 desechable con el manifiesto de instalación y datos ficticios: alta de borrador con la autoría de sesión, proyección paginada del perfil básico y búsqueda por CUI completo, guardado de una página por la persona creadora, rechazo de otra cuenta en guardado y confirmación, y actualización de etiqueta existente y rechazo de etiqueta inexistente a nivel de repositorio.
- PostgreSQL rechazó la confirmación sin fotografía demográfica. La API convierte la restricción en conflicto de estado y la transacción conserva el borrador. No se acreditó la confirmación de punta a punta desde admisión.
- Las 13 pruebas del módulo web de admisión pasaron, incluida la del selector de país de nacionalidad. El ensayo en PostgreSQL guardó países distintos para origen y nacionalidad, validó que el país de nacionalidad pertenece al catálogo y confirmó que la captura del país por sí sola no completa la fotografía demográfica.
- La instalación limpia ejecutó las migraciones 047–049. El ensayo verificó capacidades principales y adicionales vigentes, denegación antes del inicio, después del vencimiento o revocación, y rechazo cuando el ámbito requerido corresponde a otra área.
- Ensayo desechable con matriz y datos ficticios: lectura de borrador propio, denegación de lectura y descarte ajeno, descarte auditado con 046 y descarte del formulario de área por la cuenta que lo capturó. Guardería permitió gestionar a Coordinación y proyectó nombre, CUI completo, relación y teléfono para la trabajadora. Se verificó el rechazo de escritura de la trabajadora y de una ficha de otro expediente.
- Con una fotografía demográfica completada por el fixture, PostgreSQL permitió confirmar la ficha por su creadora. La captura completa de la fotografía desde el asistente de admisión sigue pendiente.
- Documentos usa el vínculo de expediente y área del esquema vigente. El ensayo comprobó descarga por área y caso y descarga global de Dirección, consulta y paginación sin documentos de otra área, versiones, carga médica permitida, rechazo de carga desde Psicología y anulación solo por Coordinación con asignación en el caso. Pasaron 33 pruebas web de Admisión y Documentos.
- En PostgreSQL desechable con la 050, una derivación al área sola no habilitó consulta infantil. La asignación de un área distinta tampoco concedió acceso. La capacidad, la derivación y la asignación vigente coincidieron para permitir la consulta individual y el listado del caso propio.
- Legal guarda la derivación interna con un destino del catálogo, verifica capacidad y pertenencia al expediente y registra el actor de sesión. Narrativas restringidas quedan disponibles desde el perfil con referencia y asignación coincidentes. PostgreSQL verificó la proyección de las secciones autorizadas, una negativa por falta de asignación, la negativa de otra área y el acceso de Dirección.
- El listado común de formularios filtra área y caso antes de paginar. PostgreSQL verificó consulta directa y listado para Medicina y excluyó las fichas médicas para Psicología. Pasaron 38 pruebas web de Legal y Beneficiarias.
- Las consultas de Legal y Trabajo Social reutilizan la autorización por expediente de formularios y filtran el total antes de paginar. PostgreSQL verificó la consulta paginada y que un área ajena obtiene cero filas y total cero. Los catálogos permitidos se verificaron contra el esquema vigente.
- PostgreSQL verificó que el egreso exige el permiso de Coordinación de Albergue y una asignación vigente. Una cuenta de personal asignada recibió denegación y el evento del egreso autorizado conservó el actor de sesión.
- La 051 pasó en PostgreSQL desechable. Se verificó que Ficha Inicial y formularios de área registran la cuenta y la fecha al confirmar y que un intento de cambiar la firma original se rechaza. Pasaron 44 pruebas web de Trabajo Social y Documentos, con una omitida.
- Legal y Social: PostgreSQL verificó alta autenticada de un borrador asignado, rechazo sin asignación, confirmación por su capturista, ausencia de firma al fallar la validación y firma por cuenta al completar el contenido.
- Captura y confirmación: PostgreSQL probó completar la fotografía de Ficha Inicial guardando Identificación, Residencia y Datos generales, y confirmó con firma por cuenta en un expediente ficticio. Medicina probó los tres tipos de consulta, rechazó borradores sin contenido y confirmó los completos. Psicología probó creación con examen mental, con confirmación aún pendiente para integrar contexto general y familiar de ambas variantes.
- Confirmación de Guardería: prueba local con PostgreSQL y datos ficticios. El repositorio rechazó el borrador incompleto y la ausencia de responsable, y aceptó las excepciones explícitas de datos familiares y escolaridad con un responsable completo. La firma quedó asociada a la cuenta que confirmó. Pasaron 51 pruebas web de Guardería. La captura y corrección del padre usan persona_relacionada y padre_nino. Se verificaron el rechazo a una cuenta trabajadora, el guardado, la consulta, el incremento de versión y la confirmación con padre registrado sin excepción paterna.
- Selector de Guardería: en PostgreSQL local y con datos ficticios, una coordinación asignada quedó sin acceso hasta recibir la referencia interna de Guardería. Con referencia vigente se devolvió el niño inscrito. La cuenta trabajadora se mantuvo sin acceso al selector.
- Correcciones: PostgreSQL probó solicitud, rechazo de duplicados, aprobación y revocación por Coordinación de Legal. Permitió dos ediciones con motivos independientes, conservó la firma original y bloqueó una edición posterior a la revocación. Pasaron 17 pruebas del motor común. La interfaz para solicitar y resolver correcciones queda pendiente.
- B.1 permanece abierta. Quedan pendientes las políticas y pruebas de las rutas cerradas por defecto y la cobertura integral de las rutas que ya declaran autorización.

### Plan de escenarios por endpoint

Cotejo de Swagger local del 2026-12-09. La tabla contiene 101 combinaciones únicas de método y ruta en 17 grupos. Cinco son públicas, 67 tienen acceso condicionado y 29 están cerradas por defecto. La ruta de cada fila lleva el prefijo `/api`. El estado HTTP destacado corresponde al caso válido planificado según el controlador. La evidencia de los cinco escenarios actuales se indica en las filas pertinentes.

**Preparación y reglas comunes por fila**

- Usar Newman con PostgreSQL local desechable, migraciones vigentes y cuentas sintéticas. Preparar casos de áreas distintas, roles principales y adicionales, asignaciones y referencias vigentes o vencidas, fichas propias y ajenas, estados de borrador y confirmación, PDF ficticio y un buzón local para correo. Reservar cuentas y expedientes independientes para escrituras.
- En cada operación protegida, comprobar HTTP 401 y el código público de autenticación aplicable sin sesión y con sesión inválida o vencida. Donde la política exija capacidad, usar además una cuenta autenticada sin esa capacidad. Esperar HTTP 403 con el código del control aplicable o HTTP 404 de ocultación cuando lo exige la ruta. Para respuestas paginadas, verificar datos y total después del filtro de autorización.
- En cada fila **Cierre**, partir de IDs y cuerpos válidos. Esperar HTTP 401 sin sesión y HTTP 403 `ACCESO_DENEGADO` con una sesión válida. En mutaciones, verificar que no cambian datos ni se registra una acción de negocio exitosa. El escenario de acceso permitido queda pendiente de una política aprobada.
- En cada operación pública, ejecutar el flujo sin JWT de acceso y usar las credenciales específicas que exige el contrato. Comparar estado y código con el contrato de la operación. En mutaciones habilitadas, comprobar efectos persistidos, actor, fecha y auditoría cuando corresponda. Un rechazo debe preservar el estado de negocio. Repetir con una semilla limpia o con fixtures independientes.
- Registrar por corrida método, ruta, caso, rol, fixture, esperado, observado, código público, verificación de datos e identificador de solicitud cuando esté disponible. Contabilizar por separado operaciones inventariadas, escenarios implementados, casos aprobados, casos fallidos y omisiones por fixture o decisión pendiente. Una omisión no cuenta como verificación.

**Orden de ejecución**

1. Mantener los cinco escenarios actuales como línea base y completar D-24 en los listados y detalles de todas las áreas aplicables.
2. Ejecutar el conjunto de denegaciones por defecto. Completar los casos de sesión, cuentas, asignaciones y capacidades antes de usar esas cuentas en los demás escenarios.
3. Completar Admisión, Perfil compartido, Catálogos, documentos y lecturas infantiles. Continuar con escrituras de áreas, Guardería, Legal, correcciones y egreso de Albergue.
4. Terminar reportes y contrastar nuevamente la matriz completa con Swagger. Cerrar una operación cuando apruebe todos sus casos aplicables a la política vigente. Registrar las políticas pendientes para el cierre institucional de B.1.

| Operación | Controlador | Política declarada | Escenario específico y HTTP válido |
| --- | --- | --- | --- |
| GET `/v1/legal/derivaciones-internas/destinos` | LegalController.destinosInternos | gestionar:referencias | **200.** Verificar el catálogo de destinos con `gestionar:referencias` y denegación sin capacidad. |
| POST `/v1/legal/beneficiarias/:id/derivaciones-internas` | LegalController.derivar | gestionar:referencias, área Legal y caso propio o asignado | **201.** Derivar desde Legal un caso propio o asignado a un destino permitido. Comparar destino inválido y caso ajeno. Verificar vínculo y actor de sesión. |
| GET `/v1/beneficiarias/:id/ficha-inicial/narrativas` | FichaInicialController.consultarNarrativas | Sesión, capacidad, referencia y asignación del área. Dirección con consulta de expediente completo | **200.** Comprobar proyección por sección con capacidad, referencia y asignación coincidentes, el alcance de Dirección y los controles de ámbito. |
| GET `/v1/albergue/estancias` | AlbergueController.listarEstancias | gestionar:estancias_albergue | **200** con Coordinación en Docker local. |
| POST `/v1/albergue/estancias` | AlbergueController.crearEstancia | Denegada por defecto | **Cierre.** Intentar crear una estancia para una beneficiaria elegible. |
| POST `/v1/albergue/estancias/buscar` | AlbergueController.buscarEstancias | gestionar:estancias_albergue | **201** con Coordinación en Docker local. |
| GET `/v1/albergue/estancias/:id` | AlbergueController.obtenerEstancia | gestionar:estancias_albergue | **200** con Coordinación en Docker local. |
| POST `/v1/albergue/estancias/:id/salidas-temporales` | AlbergueController.registrarSalidaTemporal | Denegada por defecto | **Cierre.** Intentar registrar una salida de una estancia abierta. |
| POST `/v1/albergue/estancias/:id/retornos` | AlbergueController.registrarRetorno | Denegada por defecto | **Cierre.** Intentar registrar el retorno de una estancia con salida temporal. |
| POST `/v1/albergue/estancias/:id/egreso` | AlbergueController.registrarEgreso | confirmar_egreso:estancias_albergue, asignación vigente y estancia abierta sin salida temporal | **201.** Coordinación asignada egresa una estancia abierta sin salida pendiente. Repetir con personal asignado, coordinación sin asignación vigente y estancia con salida pendiente. Comprobar actor y evento único. |
| POST `/v1/albergue/estancias/:id/nacimientos` | AlbergueController.registrarNacimiento | Denegada por defecto | **Cierre.** Intentar registrar un nacimiento en una estancia de prueba. |
| GET `/v1/albergue/resumen` | AlbergueController.obtenerResumen | gestionar:estancias_albergue | **200** con Coordinación en Docker local. |
| GET `/v1/albergue/salidas-temporales/pendientes` | AlbergueController.listarSalidasPendientes | gestionar:movimientos_albergue | **200** con Coordinación en Docker local. |
| GET `/v1/albergue/movimientos` | AlbergueController.listarMovimientos | gestionar:movimientos_albergue | **200** con Coordinación en Docker local. |
| GET `/v1/albergue/estados` | AlbergueController.listarEstados | Denegada por defecto | **Cierre.** Consultar el catálogo de estados. |
| GET `/v1/albergue/historial` | AlbergueController.historial | gestionar:estancias_albergue | **200** con Coordinación en Docker local. |
| GET `/v1/beneficiarias` | BeneficiariasController.listar | consultar:perfil_compartido | **200.** Con capacidad de perfil compartido, paginar y comparar total y proyección básica. Sin sesión, 401 ya comprobado mediante `denegacion_por_defecto`. |
| POST `/v1/beneficiarias/buscar-coincidencias` | BeneficiariasController.buscarCoincidencias | consultar:perfil_compartido | **201.** Buscar coincidencia con los criterios admitidos, incluido un CUI ficticio completo. Probar ausencia de coincidencia y validar la proyección. |
| GET `/v1/beneficiarias/:id` | BeneficiariasController.consultar | consultar:perfil_compartido | **200.** Comparar perfil básico y ausencia de campos restringidos. El 200 de Secretaría ya se comprobó mediante `admision_lectura`. |
| PATCH `/v1/beneficiarias/:id` | BeneficiariasController.actualizar | Denegada por defecto | **Cierre.** Intentar editar un perfil existente con un cuerpo válido. |
| POST `/v1/beneficiarias/:id/inactivar` | BeneficiariasController.inactivar | inactivar:expedientes | **201.** Cuenta con capacidad inactiva un expediente activo. Verificar estado y actor. Repetir para el estado ya inactivo según contrato. |
| POST `/v1/beneficiarias/:id/reactivar` | BeneficiariasController.reactivar | restaurar:expedientes | **201.** Cuenta con capacidad restaura un expediente inactivo. Verificar estado y actor. Repetir sobre un expediente activo según contrato. |
| GET `/v1/beneficiarias/:id/historial` | BeneficiariasController.historial | Denegada por defecto | **Cierre.** Consultar el historial de un expediente con movimientos. |
| GET `/v1/catalogos/paises` | CatalogosController.paises | crear:ficha_inicial | **200.** Con permiso de alta, comprobar conjunto esperado, IDs y etiquetas de países. |
| GET `/v1/catalogos/departamentos` | CatalogosController.departamentos | crear:ficha_inicial | **200.** Validar la relación país y departamento con filtros admitidos y sin mezclar países. |
| GET `/v1/catalogos/municipios` | CatalogosController.municipios | crear:ficha_inicial | **200.** Validar la relación departamento y municipio con filtros admitidos y sin mezclar departamentos. |
| GET `/v1/catalogos/:tipo` | CatalogosController.obtener | crear:ficha_inicial y lista cerrada de catálogos vigentes | **200.** Consultar un tipo permitido y uno fuera de la lista. Comprobar proyección y error según contrato. |
| GET `/v1/beneficiarias/:id/documentos` | DocumentosController.listar | Sesión + política documental en servicio | **200.** Comparar paginación y totales del caso con documentos de área propia y ajena. Verificar exclusión previa al total. |
| GET `/v1/beneficiarias/:id/documentos/contexto` | DocumentosController.contexto | Sesión + política documental en servicio | **200.** Comprobar que el contexto proyecta solo capacidades y opciones del caso y área efectivos. |
| GET `/v1/documentos/:id` | DocumentosController.consultar | Sesión + política documental en servicio | **200.** Consultar metadatos del PDF de prueba con capacidad y ámbito. Comparar con otra área y caso. Verificar proyección. |
| GET `/v1/documentos/:id/versiones` | DocumentosController.versiones | Sesión + política documental en servicio | **200.** Verificar el orden y pertenencia de las versiones. Comparar documento autorizado y ajeno. |
| POST `/v1/documentos/:id/anular` | DocumentosController.anular | Sesión + política documental en servicio | **201.** Coordinación con asignación vigente anula un documento de prueba. Comparar con personal sin capacidad y coordinación sin asignación. Verificar estado y auditoría. |
| GET `/v1/documentos/:id/archivo` | DocumentosController.archivo | Sesión + política documental en servicio | **200.** Verificar MIME y contenido del PDF, área/caso autorizado, área ajena y alcance global de Dirección según D-02. `documento_por_area` ya cubre Dirección 200 y Psicología 403. |
| POST `/v1/beneficiarias/:id/documentos/cargas` | DocumentosController.cargar | Sesión + política documental en servicio | **201.** Cargar un PDF ficticio válido con permiso de carga. Probar archivo ausente, inválido y caso o área ajenos. Verificar versión, vínculo y auditoría. |
| GET `/v1/beneficiarias/:id/hoja-evolutiva` | EvolucionController.evolucion | Denegada por defecto | **Cierre.** Leer hoja de un expediente sintético existente. |
| POST `/v1/beneficiarias/:id/hoja-evolutiva` | EvolucionController.crearEntrada | Denegada por defecto | **Cierre.** Intentar añadir una entrada válida a una hoja existente. |
| PATCH `/v1/entradas-evolutivas/:id` | EvolucionController.corregir | Denegada por defecto | **Cierre.** Intentar corregir una entrada vigente con versión válida. |
| GET `/v1/entradas-evolutivas/:id/revisiones` | EvolucionController.revisiones | Denegada por defecto | **Cierre.** Leer revisiones de una entrada con historial. |
| POST `/v1/fichas-iniciales` | FichaInicialController.iniciar | crear:ficha_inicial | **201.** Crear borradores mediante los dos ejemplos válidos de Swagger y verificar autoría e ID devuelto. `validacion_fechas` ya cubre 400 y ambos errores de formato. |
| GET `/v1/fichas-iniciales` | FichaInicialController.listar | crear:ficha_inicial y borradores propios. Secretaría puede listar las iniciales confirmadas por su cuenta en expedientes activos. | **200.** Verificar paginación y exclusión de fichas ajenas y estados fuera del alcance. Newman verificó dos páginas de confirmadas propias para Secretaría. |
| GET `/v1/fichas-iniciales/:id` | FichaInicialController.consultar | crear:ficha_inicial y borrador propio activo, o ficha inicial confirmada por la cuenta de Secretaría en un expediente activo. | **200.** Reabrir un borrador propio y consultar el detalle confirmado. Verificar denegación de las fichas ajenas y ausencia de cambios al intentar editar una confirmada. |
| PATCH `/v1/fichas-iniciales/:id/paginas/:pagina` | FichaInicialController.pagina | crear:ficha_inicial y autoría del borrador | **200.** Guardar páginas válidas y reabrir para comprobar persistencia. Probar página desconocida, campos inválidos, autoría ajena y borrador fuera de estado. |
| POST `/v1/fichas-iniciales/:id/confirmar` | FichaInicialController.confirmar | confirmar:ficha_inicial y autoría del borrador | **201.** Confirmar borrador propio completo. Comparar incompleto y ajeno. Verificar fotografía, firma de cuenta, fecha y que un rechazo conserva el borrador. |
| POST `/v1/fichas-iniciales/:id/descartar` | FichaInicialController.descartar | Sesión y autoría del borrador activo | **201.** Descartar un borrador activo propio. Comparar otro autor o estado. Verificar descarte lógico y auditoría. |
| GET `/v1/guarderia/beneficiarias/:beneficiariaId/hijos/:ninoId/padres` | GuarderiaPadresController.listar | inscribir:datos_infantiles, referencia y asignación vigentes | **200.** Listar vínculos con referencia y asignación vigentes. Comparar el caso sin referencia y el ID de un niño de otro expediente. |
| POST `/v1/guarderia/beneficiarias/:beneficiariaId/hijos/:ninoId/padres` | GuarderiaPadresController.crear | crear:fichas_guarderia, referencia y asignación vigentes | **201.** Registrar un vínculo en el caso autorizado. Comparar datos inválidos, alcance incorrecto y que el vínculo no concede permiso de recogida. |
| PATCH `/v1/guarderia/beneficiarias/:beneficiariaId/hijos/:ninoId/padres/:padreId` | GuarderiaPadresController.editar | editar:fichas_guarderia, referencia y asignación vigentes, versión del vínculo | **200.** Editar con versión vigente. Probar versión desactualizada, vínculo de otro niño y asignación vencida. Verificar versión siguiente y auditoría. |
| GET `/v1/guarderia/beneficiarias/:beneficiariaId/fichas/:formularioId/responsables` | GuarderiaResponsablesController.listar | Sesión, asignación vigente al expediente en Guardería y ficha infantil. Consulta mínima o gestión según capacidad | **200.** Comparar la vista mínima de trabajadora con la de gestión de Coordinación. Probar asignación vencida, área ajena y formulario de otro expediente. |
| POST `/v1/guarderia/beneficiarias/:beneficiariaId/fichas/:formularioId/responsables` | GuarderiaResponsablesController.crear | Sesión, gestionar:responsables_guarderia, asignación vigente y ficha en borrador | **201.** Agregar responsable a una ficha en borrador con capacidad y asignación. Probar cuerpo inválido, ficha de otro expediente y ficha confirmada. |
| PATCH `/v1/guarderia/beneficiarias/:beneficiariaId/fichas/:formularioId/responsables/:responsableId` | GuarderiaResponsablesController.editar | Sesión, gestionar:responsables_guarderia, asignación vigente y ficha en borrador | **200.** Editar responsable del borrador autorizado. Comparar cuenta sin capacidad, asignación vencida e identificador de otro formulario. Verificar persistencia. |
| GET `/v1/guarderia/beneficiarias/:id/hijos` | GuarderiaController.hijos | Sesión. Inscripción con referencia y asignación vigentes, o consulta acotada a niñas y niños con ficha confirmada para el historial autorizado | **200.** Comparar selector con referencia y asignación vigentes frente al caso de historial confirmado de D-24. Verificar `puedeInscribir`, proyección y cuenta ajena. |
| GET `/v1/guarderia/hijos/:id/fichas` | GuarderiaController.fichas | Sesión, historial confirmado por capacidad y ámbito efectivo. Filtro antes de contar y paginar | **200.** Validar historial confirmado del niño con ámbito efectivo. Comparar niño de otro expediente, área ajena, paginación y total. |
| GET `/v1/legal/beneficiarias/:id/fichas` | LegalController.legal | Sesión y consulta autorizada de fichas de Legal por expediente | **200.** Comprobar listados y totales de fichas permitidas de Legal. Aplicar D-24 a confirmadas donde corresponda y comparar expediente y área. |
| GET `/v1/legal/beneficiarias/:id/referencias` | LegalController.referencias | Sesión y consulta autorizada de referencias de Legal por expediente | **200.** Consultar referencias legales del expediente autorizado. Comprobar las exclusiones del caso ajeno y la proyección definida. |
| POST `/v1/legal/beneficiarias/:id/referencias` | LegalController.crearReferencia | Denegada por defecto | **Cierre.** Intentar crear una referencia legal válida en un caso sintético. |
| GET `/v1/legal/referencias/:id` | LegalController.referencia | Sesión, tipo de referencia Legal y autorización del expediente | **200.** Consultar referencia legal del caso autorizado. Comparar referencia de otro expediente, inexistente o de tipo distinto. |
| PATCH `/v1/legal/referencias/:id` | LegalController.editarReferencia | Denegada por defecto | **Cierre.** Intentar editar una referencia legal existente en un estado que admita edición según el contrato. |
| POST `/v1/legal/referencias/:id/confirmar` | LegalController.confirmar | Denegada por defecto | **Cierre.** Intentar confirmar una referencia legal sintética completa. |
| GET `/v1/medicina/beneficiarias/:id/fichas` | MedicinaController.obtenerFichasBeneficiaria | Denegada por defecto | **Cierre.** Consultar la ruta específica de fichas médicas de una beneficiaria con datos sembrados. La consulta autorizada de D-24 se comprueba por formularios de área. |
| GET `/v1/medicina/hijos/:id/fichas` | MedicinaController.obtenerFichasHijo | Denegada por defecto | **Cierre.** Consultar la ruta específica de fichas médicas de un niño con datos sembrados. |
| GET `/v1/beneficiarias/:id/formularios-area` | FormularioSharedController.listar | Sesión, capacidad por área y expediente antes de paginar | **200.** Aplicar la matriz D-24 a todas las variantes autorizadas. Comparar tipo, caso, varias autorías y paginación antes del total. `ficha_por_area` verificó 200 para Medicina. |
| POST `/v1/beneficiarias/:id/formularios-area` | FormularioSharedController.crear | Sesión, capacidad de gestión o creación del área del tipo y asignación vigente | **201.** Crear borrador del tipo autorizado con asignación vigente y referencia cuando corresponde. Probar tipo ajeno o inválido, caso ajeno y asignación vencida. |
| GET `/v1/formularios-area/:id` | FormularioSharedController.consultar | Sesión, capacidad por área y expediente del registro. Guardería puede reabrir su borrador propio con capacidad de edición, referencia y asignación | **200.** Aplicar D-24 a cada tipo y probar la política independiente de borradores. `ficha_por_area` verificó 200 para Coordinación de Medicina y 404 para Psicología. |
| PATCH `/v1/formularios-area/:id` | FormularioSharedController.actualizar | Sesión, gestión del área y autoría en borrador o autorización personal vigente | **200.** Guardar borrador propio y corrección personal autorizada donde aplique. Comparar otro autor, corrección vencida o revocada y versión desactualizada cuando se exija versión. |
| POST `/v1/formularios-area/:id/confirmar` | FormularioSharedController.confirmar | Sesión, gestión del área, autoría, contenido completo y firma por cuenta | **201.** Confirmar un borrador completo por su capturista. Comparar contenido incompleto, autoría ajena y estado incompatible. Verificar firma, fecha y auditoría. |
| POST `/v1/formularios-area/:id/descartar` | FormularioSharedController.descartar | Sesión, autoría, capacidad vigente en el área, estado y versión | **201.** Descartar borrador propio con versión vigente. Comparar versión desactualizada, cuenta ajena y estado incompatible. Verificar auditoría. |
| POST `/v1/formularios-area/:id/solicitudes-correccion` | FormularioSharedController.solicitarCorreccion | solicitar_correccion:correcciones y caso de la misma área | **201.** Solicitar corrección de una ficha confirmada del caso autorizado. Comparar solicitud repetida y área ajena. |
| POST `/v1/correcciones/:id/aprobar` | FormularioSharedController.aprobarCorreccion | aprobar:correcciones y coordinación vigente del área | **201.** Aprobar solicitud pendiente con Coordinación vigente del área. Probar otra área y estado incompatible. Comprobar que la autorización personal permite la edición aprobada. |
| POST `/v1/correcciones/:id/revocar` | FormularioSharedController.revocarCorreccion | revocar:correcciones y coordinación vigente del área | **201.** Revocar una autorización aprobada con Coordinación vigente del área. Verificar que el siguiente guardado queda bloqueado y la firma original se conserva. |
| GET `/v1/tipos-formulario` | FormularioSharedController.tipos | Denegada por defecto | **Cierre.** Consultar el catálogo con sesión válida. `denegacion_por_defecto` ya comprobó 403 con Médico. |
| GET `/v1/trabajo-social/beneficiarias/:id/resumen` | SocialController.resumen | Denegada por defecto | **Cierre.** Consultar el resumen de un expediente sintético con datos sociales. |
| GET `/v1/trabajo-social/beneficiarias/:id/fichas` | SocialController.social | Sesión y consulta autorizada de fichas de Trabajo Social por expediente | **200.** Listar fichas de Trabajo Social autorizadas y comparar totales. Aplicar D-24 a confirmadas donde corresponda y comprobar el alcance del expediente y del área. |
| GET `/v1/beneficiarias/:id/hijos` | NinosController.listar | consultar:datos_infantiles, referencia y asignación vigentes en la misma área | **200.** Listar con capacidad, referencia y asignación vigentes del mismo ámbito. Comparar ausencia de referencia, vigencia vencida y área ajena. |
| POST `/v1/beneficiarias/:id/hijos` | NinosController.crear | Denegada por defecto | **Cierre.** Intentar registrar un dato infantil válido en un expediente de prueba. |
| GET `/v1/hijos/:id` | NinosController.consultar | consultar:datos_infantiles, referencia y asignación vigentes en la misma área | **200.** Consultar detalle con el mismo ámbito y relación con el caso. Comparar ID ajeno, asignación vencida y referencia de otra área. |
| PATCH `/v1/hijos/:id` | NinosController.actualizar | Denegada por defecto | **Cierre.** Intentar actualizar un registro infantil existente. |
| POST `/v1/hijos/:id/inactivar` | NinosController.inactivar | Denegada por defecto | **Cierre.** Intentar inactivar un registro infantil activo. |
| POST `/v1/hijos/:id/reactivar` | NinosController.reactivar | Denegada por defecto | **Cierre.** Intentar reactivar un registro infantil inactivo. |
| GET `/v1/reportes/administracion` | ReportesController.consultarAdministracion | consultar:reportes_institucionales | **200.** Consultar con capacidad aprobada y comparar filtros y cifras con el fixture. Validar la inclusión y exclusión según la fuente y el contrato confirmados. |
| GET `/v1/reportes/administracion/listados` | ReportesController.listarPersonas | consultar:reportes_institucionales | **200.** Consultar listados de personas con capacidad aprobada. Verificar filtros, paginación y proyección de la respuesta. |
| GET `/v1/reportes/valores-otros` | ReportesController.listar | gestionar:categorias_aprobadas | **200.** Listar valores «Otros» con `gestionar:categorias_aprobadas`. Comparar cuenta con consulta de reportes pero sin capacidad de gestión. |
| PATCH `/v1/reportes/valores-otros/etiqueta` | ReportesController.actualizarEtiqueta | gestionar:categorias_aprobadas | **200.** Cambiar una etiqueta existente con capacidad de gestión. Probar etiqueta inexistente o inválida y verificar el valor guardado y la auditoría aplicable. |
| POST `/seguridad/usuarios/:id/asignaciones` | AsignacionesController.asignar | asignar:roles_ambitos | **201.** Crear asignación adicional con rol, ámbito y fechas aprobados. Comparar no iniciada y vigente en Capacidades. Verificar actor, fechas inválidas y actor sin capacidad. |
| POST `/seguridad/asignaciones/:id/revocar` | AsignacionesController.revocar | asignar:roles_ambitos | **201.** Revocar una asignación vigente. Verificar la pérdida de su capacidad efectiva y el actor. Probar sobre una asignación ya revocada conforme al contrato. |
| POST `/seguridad/solicitar-verificacion-correo` | SeguridadController.solicitarVerificacionCorreo | Solo sesión | **200.** Solicitar verificación con una cuenta autenticada y correo sintético. Verificar la entrega en el buzón local. Probar solicitudes repetidas según el contrato. |
| POST `/seguridad/confirmar-verificacion-correo` | SeguridadController.confirmarVerificacionCorreo | Pública | **200.** Confirmar usando el token emitido para la cuenta. Verificar la marca de correo y el tratamiento de token inválido, vencido o ya usado. |
| POST `/seguridad/solicitar-recuperacion` | SeguridadController.solicitarRecuperacion | Pública | **200.** Solicitar recuperación para una cuenta sintética con correo verificado y para una dirección inexistente. Comparar las respuestas públicas y comprobar la entrega en el buzón local. |
| POST `/seguridad/restablecer-contrasena` | SeguridadController.restablecerContrasena | Pública | **200.** Restablecer con token vigente. Comprobar el acceso con la nueva contraseña, el rechazo de la anterior y el comportamiento con un token vencido o consumido. |
| POST `/seguridad/login` | SeguridadController.login | Pública | **200.** Ingresar con una cuenta activa. Validar el contrato de sesión y la respuesta genérica al usar contraseña incorrecta, cuenta inexistente o inactiva. El MCP ya usa esta ruta como preparación. |
| POST `/seguridad/renovar-token` | SeguridadController.renovarToken | Pública | **200.** Renovar una sesión sintética con su credencial vigente. Comprobar el contrato de renovación y el rechazo de una credencial inválida, vencida o revocada. |
| GET `/seguridad/perfil` | SeguridadController.obtenerPerfil | Solo sesión | **200.** Verificar identidad y rol de la cuenta de sesión y proyección permitida. El 200 de Secretaría ya se comprobó mediante `admision_lectura`. |
| GET `/seguridad/capacidades` | SeguridadController.obtenerCapacidades | Solo sesión | **200.** Comparar capacidades del rol principal y de una asignación adicional vigente, futura, vencida y revocada. El 200 de Secretaría ya se comprobó mediante `admision_lectura`. |
| GET `/seguridad/prueba-admin` | SeguridadController.probarAdministrador | crear:usuarios | **200.** Comparar cuenta con `crear:usuarios` y una sin la capacidad. |
| GET `/seguridad/prueba-expediente` | SeguridadController.probarExpediente | consultar:expediente_completo | **200.** Comparar una cuenta con `consultar:expediente_completo` y una sin la capacidad. |
| GET `/seguridad/prueba-ambito/:expedienteId` | SeguridadController.probarAmbito | consultar:seccion_medica + área y expediente | **200.** Comparar capacidad médica y expediente asignado con los controles de área, expediente y vigencia. |
| GET `/seguridad/prueba-psicologia/:expedienteId` | SeguridadController.probarPsicologia | consultar:seccion_psicologica + área y expediente | **200.** Comparar capacidad de Psicología y expediente asignado con los controles de área, expediente y vigencia. |
| POST `/seguridad/logout` | SeguridadController.logout | Solo sesión | **200.** Cerrar una sesión de prueba y comprobar que el token de esa sesión se rechaza después. El MCP ya comprueba el cierre como limpieza. |
| PATCH `/seguridad/usuarios/:id/desactivar` | SeguridadController.desactivarUsuario | inhabilitar:usuarios | **200.** Desactivar una cuenta sintética secundaria. Comprobar estado, auditoría y rechazo de un nuevo inicio de sesión. |
| PATCH `/seguridad/usuarios/:id/reactivar` | SeguridadController.reactivarUsuario | habilitar:usuarios | **200.** Reactivar una cuenta sintética desactivada. Comprobar estado, auditoría y que puede ingresar de nuevo con sus credenciales válidas. |
| POST `/seguridad/usuarios` | SeguridadController.crearUsuario | crear:usuarios | **201.** Crear una cuenta sintética secundaria con rol permitido. Verificar identidad, actor y rechazo de datos inválidos o de duplicidad. |
| PATCH `/seguridad/cambiar-contrasena` | SeguridadController.cambiarContrasena | Solo sesión | **200.** Cambiar la contraseña de una cuenta desechable. Probar contraseña actual incorrecta, nueva inválida e ingreso posterior con la nueva. |

Dependencias para la aplicación segura de la matriz:

- Beneficiarias y Ficha Inicial: separar perfil compartido de campos restringidos antes de abrir detalle o listado. Resolver referencia y asignación en la misma área, conservar autoría y restringir mutaciones por estado. La cabecera y las secciones usan `ficha_atencion` y `ficha_atencion_seccion`. La confirmación completa requiere la fotografía demográfica y otros datos estructurados que el asistente de admisión aún no persiste en sus tablas canónicas.
- Niñez y Guardería: verificar pertenencia simultánea a expediente, niño e inscripción o formulario según ruta, la referencia y asignación para lecturas infantiles y la proyección mínima para responsables. No abrir las respuestas heredadas con un permiso general.
- Áreas, evolución, Legal y Albergue: resolver el recurso persistido a área y expediente antes de leerlo, aplicar autoría o asignación vigente y comprobar transiciones y autorizaciones de corrección. Las rutas de lista necesitan el filtro antes del conteo y la paginación. Algunos servicios y repositorios aún identifican área o actor mediante variables de prueba del servidor.
- Documentos: verificar con PostgreSQL lectura, versiones, descarga, carga y anulación por rol, área, caso y vigencia. La capacidad de descarga es independiente y su semilla está preparada.
- Catálogos y reportes: comprobar por separado las capacidades de alta de Ficha Inicial, consulta de reportes y gestión de valores «Otros». La exportación conserva su propia política.
- Cuentas y asignaciones: comprobar coherencia entre la capacidad de asignación y la identidad autorizada por el trigger. Las rutas de prueba de Seguridad no sustituyen las rutas institucionales.

## Seguridad: cierre de rutas de documentos — 2026-12-08

La suite HTTP `src/modules/seguridad/testing/seguridad-http.spec.ts` pasó 25 pruebas con JWT, persistencia y servicios simulados. Las siete rutas de documentos deniegan peticiones sin política y no llaman al servicio correspondiente. Esto verifica el cierre por defecto; no acredita acceso permitido ni autorización por expediente, área o capacidad de descarga. No se consultó ni modificó PostgreSQL.

Se verificó después que un permiso explícito prevalece sobre `Publico` heredado de un controlador: la ruta de prueba devuelve 401 sin sesión, 403 sin capacidad y 200 con capacidad simulada. La suite HTTP y las pruebas unitarias de ambos guards pasaron 47 pruebas; la compilación TypeScript del backend también pasó. No acredita todavía las políticas de las rutas institucionales pendientes.

## Consultas de autorización contra Neon — 2026-12-08

- Responsable: Julio Tzicap. Se extrajeron las seis consultas SELECT actuales de PermisosGuard, AmbitoGuard y BeneficiariaAmbitoGuard y se ejecutaron parametrizadas en `BEGIN READ ONLY` sobre `nuevos_horizontes_refactor_pruebas_20261207`.
- Resultado: las seis consultas son aceptadas por PostgreSQL real y devuelven denegación para IDs inexistentes. No se crearon registros ni sesiones ni se alteró el esquema.
- Límite: esto verifica compatibilidad SQL y rechazo básico, no demuestra acceso positivo por rol, vencimiento con datos reales ni cobertura de todas las rutas. El ejecutor local permanece fuera del repositorio.

## Pruebas locales de interfaz — 2026-12-08

- Responsable: Julio Tzicap. `node node_modules/vitest/vitest.mjs run --config vite.config.ts --exclude '**/*.live.test.tsx' --reporter=dot` desde `frontend`: 44 archivos y 271 pruebas aprobadas.
- Se actualizaron pruebas de Legal, Social y Guardería al flujo actual de guardado, revisión y descarte. La prueba de Social ya no presupone un indicador de riesgos que la pantalla no implementa; D-05 sigue pendiente.
- Se excluyeron pruebas live; este resultado no verifica autorización real, integración con Neon ni corrección de las reglas de negocio pendientes. No se modificó la base.

## Seguridad: regresión HTTP de sesiones — 2026-12-08

- Responsable: Julio Tzicap. Pruebas HTTP locales con persistencia simulada comprueban rechazo de sesión revocada (401), cuenta inactiva (401) y contraseña pendiente en operación institucional (403), sin llegar a consultar permisos.
- Suite de Seguridad: 62 pruebas aprobadas en 11 suites; 8 pruebas de integración omitidas en 3 suites. No acredita pruebas reales de Neon ni permisos completos por expediente. No se modificó la base.

## Pruebas backend de regresión — 2026-12-08

- Responsable: Julio Tzicap. `node node_modules/jest/bin/jest.js --config jest.config.cjs --runInBand`: 31 suites y 136 pruebas aprobadas; 3 suites y 8 pruebas de integración omitidas. Son pruebas locales, principalmente con dependencias simuladas; no acreditan autorización ni auditoría integral sobre Neon.
- La estructura de Neon se inspeccionó en solo lectura: existe `asignacion_expediente`, con inicio y fin, pero no se encontró `usuario_rol_asignacion`. La integración de roles adicionales queda pendiente de una estructura aprobada; no se crean tablas ni se modifican datos.

## Auditoría de admisión con identidad autenticada — 2026-12-08

- Responsable: Julio Tzicap. Las escrituras manuales de Beneficiarias y Ficha Inicial reciben el identificador de la sesión verificada y lo establecen junto al motivo en la transacción; no usan el actor técnico de pruebas. El proceso automático de descarte conserva una identidad técnica separada cuya autorización sigue pendiente.
- Validación local: 31 pruebas aprobadas en seis suites de Beneficiarias, Ficha Inicial y actor de auditoría, usando dependencias simuladas; TypeScript de aplicación aprobado. Se comprueba propagación del ID, incluido un bigint mayor al rango seguro de JavaScript.
- Pendientes: pruebas HTTP completas y verificación de auditoría y rollback en PostgreSQL, controles por expediente y compatibilidad del esquema vigente. Las rutas sin permisos declarados permanecen bloqueadas; no se modificó Neon.

## Seguridad: consulta de reportes mediante capacidades — 2026-12-07

- Responsable: Julio Tzicap. `GET /api/v1/reportes/administracion` y `/api/v1/reportes/administracion/listados` requieren `consultar:reportes_institucionales` de PostgreSQL. Se retira para estas dos consultas la comparación exclusiva con el nombre de Administrador General, de acuerdo con las capacidades de Dirección y Administración de la matriz aprobada.
- HTTP local sobre el controlador real, con JWT, repositorios y servicio de reportes simulados: 401 sin token; 200 para Dirección con capacidad; 403 sin capacidad. Diez pruebas HTTP de Seguridad aprobadas. Los resultados no prueban cifras, filtros ni permisos reales de una sesión de Neon.
- Las rutas de valores Otros y edición de etiquetas mantienen su restricción heredada y quedan denegadas por la política global mientras no se resuelva su mapeo exacto a capacidades aprobadas. No se añade una capacidad por inferencia.
- Sin cambios de datos o esquema en Neon. Continúan pendientes ámbito, asignaciones adicionales y aceptación integral.

## Seguridad: reactivación y precisión de identificadores — 2026-12-07

- Responsable: Julio Tzicap. Las rutas de inhabilitar y habilitar cuentas conservan IDs como cadenas mediante `ParseBigIntIdPipe`, evitando la conversión a `number`.
- Reactivación: el conflicto `23505` del índice `uq_usuario_correo_electronico` de 045 se traduce a 409 después del rechazo de la transacción. No se cambia el correo ni se altera el índice; errores distintos se conservan para su tratamiento general.
- Cuatro pruebas aisladas aprobadas: conflicto directo/envuelto, conservación de fallo ajeno y precisión de bigint. Comprobación TypeScript aprobada. No se ejecutó reactivación en Neon; concurrencia y rollback reales quedan pendientes de autorización de pruebas de escritura.

## Seguridad: denegación global por operación — 2026-12-07

- Responsable: Julio Tzicap. Cambio local en preparación, sin despliegue.
- `PermisosGuard` se registra después del guard de autenticación mediante `APP_GUARD`. Una operación institucional sin permiso declarado se rechaza con 403. `Publico` conserva las cinco excepciones documentadas; `SoloSesion` se limita a perfil propio, logout, cambio de contraseña propia y solicitud de verificación del propio correo, siempre después de validar sesión.
- HTTP local con dependencias simuladas: ruta sin guard local rechazada sin JWT (401) y con sesión pero sin permiso declarado (403); ruta propia exige sesión; ruta pública explícita funciona sin JWT; operación con permiso mantiene 403/200 según autorización.
- Suite de Seguridad: 47 pruebas aprobadas, 8 de integración omitidas. TypeScript sin errores. No se ejecutaron escrituras en Neon.
- Impacto transitorio: las rutas de negocio que aún no declaran permisos quedan bloqueadas incluso para cuentas activas. Falta integrar capacidades y ámbitos ruta por ruta, filtrar listados y campos y validar recorridos autorizados. No desplegar esta etapa como solución institucional terminada.

## Seguridad: autenticación global — 2026-12-07

- Responsable: Julio Tzicap. Trabajo local sobre `main`, sin publicación ni cambios en Neon.
- Se recupera el decorador `Publico` de `e43111e` y se integra el guard existente mediante `APP_GUARD`. Excepciones: login, renovación, solicitud y consumo de recuperación, y confirmación de correo; cada una conserva su validación propia. Solicitar verificación exige sesión. No existen controladores de Health/Home en esta versión.
- Contrato: cualquier controlador Nest sin excepción pública requiere sesión; se conserva el bloqueo por cambio obligatorio de contraseña. Esto no completa permisos por operación, ámbito ni campos.
- Pruebas: `node node_modules/jest/bin/jest.js --config jest.config.cjs --runInBand src/modules/seguridad`: 9 suites y 45 pruebas aprobadas; 3 suites y 8 pruebas de integración omitidas. HTTP local con dependencias simuladas comprueba 401 sin sesión en controlador sin guard local, acceso público explícito, JWT inválido, 403 sin permiso y acceso autorizado.
- TypeScript: `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.build.json` aprobado.
- Neon: conexión TLS y consultas explícitas en `BEGIN READ ONLY` a estructura y catálogos; no se ejecutan pruebas de escritura. Existen 22 roles. Pendientes: contraste exhaustivo de capacidades, matriz completa de endpoints, autorización transversal y pruebas HTTP/E2E con Neon. No acredita preparación productiva.
- Historial: `8386c21` no contiene permisos en el controlador de Ficha Inicial; `66ff94b` añade autenticación a main. `e43111e`, fuera de la ascendencia de main, contiene permisos adicionales: su ausencia se clasifica como integración pendiente de comprobar, no como pérdida demostrada en merge.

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

## Descarga PDF desde React — 2026-12-09

- La prueba documental confirma que la versión vigente se descarga mediante un `Blob` y que la interfaz dispara el enlace de descarga con el identificador correspondiente. No realiza una descarga real en Chrome ni valida el bucket institucional.
- `pnpm --dir frontend run check` pasó después de agregar los casos de nueva versión y descarga: TypeScript, 49 archivos de pruebas aprobados y 3 omitidos; 324 pruebas aprobadas y 3 omitidas; compilación de Vite correcta. El backend/inventario ya habían pasado en `pnpm check` anterior al cambio de pruebas.
- Commit de la prueba: `8f5130b`.

## Compatibilidad de consultas del Frente C — 2026-12-13

- En la rama `refactorizacion/modulos-atencion`, `pnpm run build` compiló API y frontend.
- `pnpm run test:all`: Jest backend, 45 suites aprobadas y 3 omitidas (233 pruebas aprobadas, 8 omitidas); Vitest frontend, 49 archivos aprobados y 3 omitidos (325 pruebas aprobadas, 3 omitidas).
- `node --check` y `git diff --check` pasaron para las pruebas de integración ajustadas. Sus SQL dejaron de consultar `identidad_al_atender` y `documento_area.formulario_id`; ahora verifican las columnas de fotografía vigentes y la persistencia documental por expediente/área.
- La inspección estática aún detecta consultas públicas de Hoja Evolutiva a `entrada_evolutiva.formulario_id` y `formulario_area.area_id`, además del endpoint de estados de Albergue que consulta `estado_albergue`. No se cambiaron porque los contratos están pendientes en D-25 y D-26. Los campos capturables retirados de Psicología siguen pendientes de D-28; la identidad histórica, D-33.
- No se ejecutaron pruebas de integración con PostgreSQL ni se consultó Neon en esta verificación, para mantener las bases sin cambios. La inspección de esquema local de solo lectura y sus equivalencias se registran en `INTEGRACION_MODULOS.md`; no certifica otro ambiente.
- Alcance: compilación, pruebas unitarias y revisión estática. No acredita autorización dinámica por rol, recorridos HTTP contra PostgreSQL ni disponibilidad institucional.

### Integración de Ficha Inicial, Legal, Trabajo Social y Guardería

- Ficha Inicial identifica la respuesta de alfabetismo pendiente y enlaza con el paso de Datos y salud.
- Legal y Trabajo Social conservan los borradores propios, validan la admisión confirmada al crear una ficha y usan la autorización vigente para corregir fichas confirmadas.
- Guardería gestiona hijos, solicitudes de edición y desvinculación, y responsables por niño. La búsqueda por documento se envía en el cuerpo de la solicitud.
- La verificación local contra main del PR 74 incluyó compilación de API y web, 246 pruebas de backend, 376 de frontend y cinco verificaciones de migraciones. La prueba de descarga PDF falla también en main con el mismo entorno.
- Las migraciones 067 a 070 se aplicaron en una copia local del respaldo. Una segunda prueba con una ficha previa comprobó el traspaso del responsable a la tabla por niño. La actualización de un entorno compartido requiere revisar su historial antes de ejecutar los archivos pendientes.
