# Planificación técnica y estado de módulos

Este documento concentra planes de reconstrucción y estado técnico de módulos.
No crear planes, inventarios ni cierres por área; actualizar la fila aplicable
y registrar la publicación en `HISTORIAL_DOCUMENTAL.md`.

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
| B. Seguridad | Compañero | Sesiones, autorización, cuentas y auditoría de seguridad. | Publicar una interfaz compartida para A y los demás módulos; no acoplar a roles por nombre. |
| C. Módulos de atención | Por asignar tras A/B | Medicina, Psicología, Legal, Social, Guardería, Albergue y evolución. | Pueden inventariarse en paralelo; integrar escrituras y autorización al disponer de A/B. |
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

### B. Seguridad y cuentas — compañero

- [ ] Inventariar rutas y capacidades, identificar acceso faltante por operación, ámbito, caso, referencia, asignación, autoría, vigencia y estado. Denegar por defecto y aplicar la matriz aprobada.
- [ ] Acordar con A/C una interfaz de contexto autenticado y autorización para lectura, creación, confirmación y descarte. Definir errores y manejo de transacciones de auditoría sin cambiar contratos por inferencia.
- [ ] Aplicar el perfil compartido y sus límites, documentos del área, permisos independientes de consultar/imprimir/descargar/exportar y consulta de auditoría sensible con motivo.
- [ ] Completar asignaciones adicionales, vigencias y revocación de sesiones al vencer Digitalización; preservar el rol principal y el historial de autoría.
- [ ] Compatibilizar creación y reactivación con el correo único entre cuentas activas de la 045. Resolver la opción pendiente de cambio de correo y revocación en D-02.
- [ ] Probar usuario/contraseña, verificación de correo, recuperación, segundo factor por correo, cierre y rotación de sesiones, expiración y límites de intentos; completar únicamente las reglas ya decididas.
- [ ] Ensayar privilegios mínimos para la conexión de aplicación, identidad separada para migraciones y validación TLS. Coordinar con E sin publicar secretos.
- [ ] Probar accesos positivos y negativos por rol, caso propio/asignado/ajeno, área, referencia, vigencia, API y URL directa; incluir Dirección, Administración, Secretaría, Guardería y Digitalización.
- Cierre: matriz de pruebas con evidencia por operación y caso; documentación de contratos y políticas compartidas.

### C. Áreas, Guardería, Albergue y documentos

- [ ] Comparar los mapeos y SQL de cada módulo con el esquema final, incluidos `formulario_area`, `documento_area`, `entrada_evolutiva`, `padre_nino` y estados derivados de Albergue.
- [ ] Adaptar Medicina, Psicología, Legal y Social por módulo, conservando transacciones, versiones, auditoría, permisos de área y flujos confirmados.
- [ ] Integrar correcciones personales autorizadas por coordinación, con vigencia y revocación según la matriz. No resolver reglas pendientes de D-04/D-05 por inferencia.
- [ ] Guardería: coordinación conserva sus permisos aprobados; trabajadora consulta nombre, DPI/CUI y parentesco del representante asignado. Paternidad no concede permiso de recogida y no se registran entradas/salidas de niñas o niños. Verificar acceso y contratos.
- [ ] Albergue: verificar ingreso, salida temporal, retorno, egreso definitivo, nacimientos, historial y permisos. Sin administración de espacios ni gestión documental en el alcance aprobado.
- [ ] Documentos: acceso por área y caso, separación entre lectura y descarga y auditoría; integrar bucket privado y enlaces temporales cuando se definan los detalles de D-03.
- [ ] Resolver y volver a ejecutar las pruebas fallidas de Legal, Social y Guardería; probar cada módulo con roles permitidos y denegados.
- Cierre: cada área tiene recorrido propio persistido y auditado, contratos actualizados y pruebas con su matriz de acceso.

### D. Reportes

- [ ] Identificar la fuente y unidad de conteo de cada uno de los 17 bloques, incluyendo acciones; documentar los campos de Ficha Inicial que los alimentan y elevar ambigüedades a D-06/D-14.
- [ ] Limitar consolidado, MINGOB y listado anual a Fichas Iniciales confirmadas, filtrando por fecha de creación según decisión vigente. Seguimiento queda fuera hasta su definición.
- [ ] Incorporar `Sin dato`, alfabetización separada de escolaridad, hijas e hijos de cualquier edad y conteo de gestación conforme a las decisiones recibidas.
- [ ] Confirmar rangos del consolidado y mapeo de acciones pendientes. En MINGOB conservar etiquetas exigidas y rangos internos acordados, documentando su diferencia y probando los límites.
- [ ] Acordar columnas y numeración del listado anual/MINGOB; probar filtros por año/mes, impresión y exportación Excel/PDF conforme a permisos.
- [ ] Comparar totales y filas con datos sintéticos confirmados en PostgreSQL, incluidos cero resultados, fechas límite y valores ausentes.
- Cierre: matriz de indicadores con fuente y casos de prueba, resultados conciliados y permisos probados.

### E. Migraciones, datos y operación

- [ ] Conciliar el estado real de los ambientes con el manifiesto y completar la evidencia de 045/046 reportadas como aplicadas. Registrar cada ejecución futura conforme a D-01.
- [ ] Revisar las garantías de 046 con registros históricos, relaciones compartidas, concurrencia, borradores creados por cuentas inactivas y actor automático; documentar limitaciones antes de integrarla con A/B.
- [ ] Completar y probar la semilla sintética de perfiles y Fichas Iniciales confirmadas en laboratorio; verificar repetición y datos para reportes. Evitar cuentas o datos de demostración en la base institucional.
- [ ] Preparar instalación institucional vacía con catálogos funcionales, geografía, roles y permisos; crear la primera cuenta administrativa mediante el procedimiento auditado aprobado. La base histórica se conserva sin traslado automático.
- [ ] Definir y probar bucket privado, enlaces, validaciones, retención y recuperación pendientes de D-03.
- [ ] Preparar producción en DigitalOcean y pruebas en Render/Neon según la propuesta recibida. Cerrar D-07 para responsabilidades, ubicación y frecuencia de copias, pérdida aceptable y recuperación; ensayar restauración.
- Cierre: inventario y bitácora por ambiente, despliegue reproducible, respaldo y restauración comprobados.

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

| Tema | Estado técnico | Siguiente trabajo permitido |
| --- | --- | --- |
| Social | Cuenta con módulo backend y frontend propios, consultas TypeORM, ficha, listado, resumen, borrador, confirmación, descarte y vínculo dirigido a Documentos. | Mantener contratos y pruebas; la escritura de hoja evolutiva, riesgos estructurados y reglas institucionales sólo avanzan al resolver D-04 y D-05. |
| Legal | Variante propia integrada sobre el motor común de formularios. | Revisar operaciones simples de persistencia conforme a D-09, sin modificar contratos ni reglas institucionales no confirmadas. |
| Guardería | Cuenta con módulos propios y estructuras para responsables autorizados y paternidad. | Verificar el estado real de las migraciones 015 y 016 antes de desplegar; no ampliar permisos ni relaciones familiares sin decisión confirmada. |
| Documentos | El módulo común conserva carga, versión, anulación y asociación por formulario. | Resolver D-03 antes de asumir almacenamiento, enlaces, antivirus o ciclo de vida de producción. |
| Autenticación y autorización | Sólo hay contexto técnico de desarrollo; no equivale a sesión productiva. | Esperar resolución D-02; no introducir permisos o identidades inferidos. |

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
