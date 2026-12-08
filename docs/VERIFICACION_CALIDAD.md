# Verificación y calidad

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
