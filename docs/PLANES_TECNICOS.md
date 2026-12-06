# Planificación técnica y estado de módulos

Este documento concentra planes de reconstrucción y estado técnico de módulos.
No crear planes, inventarios ni cierres por área; actualizar la fila aplicable
y registrar la publicación en `HISTORIAL_DOCUMENTAL.md`.

## Estado actual

Última normalización local, 2026-12-03: 097 obtiene el área del tipo de
formulario y mantiene la firma y la inmutabilidad del área de tipos usados;
098 audita estancias, movimientos y eventos de Albergue; 099, 102 y 103
trasladan los campos estructurados «Otro» identificados a fotografías y
relaciones. Las narrativas se conservan. Las relaciones nuevas tienen control
de autorización sobre fichas confirmadas. No se infiere contenido anterior y
las migraciones se detienen ante JSON histórico que requiere conciliación.

Autorizaciones D-57, 2026-12-03: 100–101 admiten solicitudes para atención o
área, aprobación por la coordinación correspondiente, 24 horas de vigencia,
varias correcciones del solicitante y revocación. Se protegen cabeceras y
detalles, y la confirmación inicial puede completarse en su transacción. Las
pruebas cubren autorización ajena, coordinación incorrecta, vencimiento y
revocación. La identidad en `new_horizons.actor_id` aún debe establecerse de
forma confiable por la aplicación y sus privilegios; D-02 sigue pendiente.

Revisión restante de secciones: D-63 quedó aclarada y 104–105 estructuran
agresiones a familiares y apoyo previo. El backend y las consultas de reportes
que todavía usan JSON o columnas retiradas requieren adaptación. La revisión de
las claves del formulario antiguo culminó con la restricción de narrativas de 118.

Revisión JSON, 2026-12-03: la única columna JSON de contenido de ficha es
`ficha_atencion_seccion.contenido`. La consulta local de nombres de claves no
encontró contenido. 106 impide duplicar ahí los campos con destino ya existente
en identidad y acompañante, residencia y categorías, fotografía demográfica,
salud y discapacidad, motivos, tipos de violencia, objetos, riesgos y origen de
referencia; se conservan los textos narrativos. La migración se detiene ante
claves históricas que requieren conciliación. Las claves de tiempo de embarazo,
referencias históricas se rigen por D-67. 109 ubica el episodio en análisis de
riesgo y la evaluación en entrevista inicial, elimina tiempo de embarazo y
obtiene la entrevistadora desde la cuenta creadora. 110 y 112 exigen los siete
datos acordados al confirmar y 112 permite iniciar el seguimiento con la última
fotografía confirmada del expediente, sin sobreescribir borradores existentes.
107 aplica a la fotografía demográfica las reglas aprobadas de municipio de
origen y de residencia al confirmar; no exige crear fotografías históricas.
108 impide duplicar en JSON los datos de persona agresora ya estructurados por
ficha. 111 estructura el horario y conserva el contacto declarado en cada ficha.
113 documenta las recomendaciones de la ficha sin tratarlas como derivaciones
cumplidas; conserva el nombre histórico y admite varios destinos externos libres.
114 conserva nombre y nacionalidad declarados por ficha; 115 exige origen,
residencia y descripción para etnia, escolaridad y ocupación «Otra» al confirmar.
116 usa el marcador de categoría «Otra» y 117 copia las categorías residenciales
y discapacidades activas al inicializar la fotografía de seguimiento.
118 limita los contenidos de sección a las seis narrativas acordadas y objetos
vacíos; cualquier otro contenido histórico requiere conciliación previa.

Normalización de identidad, detalles e históricos, 2026-12-03: 084 retira el
tipo redundante de siete detalles de área conservando su validación; 085–089
separan identidad histórica, datos de agresor y documentos vigentes, y 090–092
vinculan responsables existentes y sacan la identificación estructurada del JSON.
Las migraciones se aplicaron a la base local con respaldos previos. El backend
todavía debe adaptarse a estos cambios y a los permisos de las nuevas relaciones.
Los JSON narrativos aprobados se conservan; los demás campos estructurados dentro
de secciones deben revisarse individualmente antes de retirarlos.

Revisión inicial de tablas sin consumidores directos: la ausencia de referencias
textuales en `src` no prueba inutilidad, ya que varias tablas se usan por claves,
triggers o funciones y el backend está pendiente de adaptación. Se conservan
`coordinacion_usuario` y `autorizacion_modificacion_ficha` por D-57, así como
`clasificacion_ocupacion` y la fotografía de Psicología por decisiones vigentes.
La 093 retira el catálogo `estado_estudio` por D-58 y conserva sí/no/sin dato
en un atributo booleano. La 094 retira el catálogo `estado_albergue` por D-59 y
expone datos derivados de la estancia y sus movimientos. La 095 reemplaza el
catálogo vacío `tipo_acompanante` por parentescos y acompañante de ficha inicial;
la 096 comprueba fecha, consideración de edad y datos del acompañante si existe.
El aviso web es general; la selección y captura requieren integración posterior.
No se elimina ninguna otra
tabla basándose sólo en que esté vacía o no aparezca en una consulta de reportes.

Reportería D-49, 2026-12-03: 083 selecciona la ficha confirmada de creación más
reciente dentro del período y permite obtener la fuente general, inicial o de
seguimiento. La primera atención histórica conserva su criterio independiente.
Se aplicó en la base local tras respaldo en
`/tmp/nh-respaldo-8xR6FG/antes-083.dump` y se actualizó el esquema consolidado;
las consultas y permisos de aplicación requieren integración posterior.

Albergue, 2026-12-03: 080 obliga a que un evento y su movimiento pertenezcan a
la misma estancia; 081 incorpora Albergue Temporal como área y 082 exige una
cuenta interna o nombre de persona externa para cada salida. Se aplicaron a la
base local con respaldos previos; el esquema consolidado y los catálogos se
actualizaron. Según D-48, el control para que Albergue no gestione documentos
corresponde a la aplicación; también falta adaptar los consumidores que usan
`trabajador_asignado`.

Catálogo de parentescos D-43, 2026-12-03: el esquema de instalación nueva
excluye `parentesco`, que ya no se utiliza para responsables de Guardería. La
base local anterior conserva el catálogo y su registro de prueba. La comparación
del esquema omite este catálogo y el archivo documental histórico D-24.

Relación libre D-42, 2026-12-02: la 077 sustituyó la selección de parentesco de
Guardería por `relacion` de texto obligatorio, con auditoría existente. La base
local se respaldó previamente en
`/tmp/new_horizons_antes_077_238845e7a5d8466390d55f928ff73cd8.dump`; el esquema
de instalación y la carga de catálogos se ajustaron. Los responsables antiguos
requieren conciliación antes de aplicar 077 a otros ambientes. El catálogo
`parentesco` permanece por ahora; su necesidad se evalúa separadamente.

Estado anterior, sustituido por D-42: 076 vinculó Guardería al
catálogo `parentesco` y exige descripción si se selecciona «Otro». La categoría
única se identifica por indicador estable; la semántica no se puede cambiar
mientras esté en uso. La base local contenía cero responsables y se respaldó en
`/tmp/new_horizons_antes_076_e47d5e7f02434410af61e26355d13f02.dump` antes de
aplicar; el esquema y seed de instalación se actualizaron. Otros ambientes con
responsables históricos o categorías ambiguas requieren conciliación. Las demás
opciones del catálogo continúan pendientes de definición institucional.

Ocupación de cónyuge D-39, 2026-12-02: la 075 reemplaza la referencia
provisional al catálogo de ocupaciones por texto declarado en la atención.
Se aplicó en local tras respaldo
`/tmp/new_horizons_antes_075_48dd2f005a104ea7a6b4eaebe9d91a5f.dump` y el
esquema de instalación se regeneró. Si otra base contiene referencias previas,
la migración se detiene para conciliarlas sin descartarlas.

Psicología de mujeres D-27/D-36–D-38, 2026-12-02: la 074 sustituyó la tabla
vacía `familiar_declarado` por datos opcionales de un cónyuge por ficha, con
fotografía de nombre, edad, religión y ocupación y vínculo opcional a identidad
existente de padre o agresor. La migración no descarta registros históricos y
aborta ante datos o dependencias adicionales. Respaldo previo local:
`/tmp/new_horizons_antes_074_a24f6f7b3648427988505a7d20c628ad.dump`. Los
consumidores antiguos requieren adaptación; el esquema de instalación fue regenerado.

Psicología de mujeres D-29/D-31–D-35, 2026-12-02: 072 y 073 se aplicaron en
una transacción local tras respaldo en
`/tmp/new_horizons_antes_072_073_b6ca30fe345e43f3908492996bbf2cdb.dump`.
La condición de vida de cada hija o hijo es independiente de `activo`; una
confirmación fotografía la edad y condición de los registros activos. La vista
de totales distingue información pendiente de cero confirmado. La 073 detiene
la actualización si hay totales históricos que deban conciliarse. Las lecturas
y escrituras de la aplicación anterior requieren adaptación; esta etapa sólo
alcanza la base de datos. El esquema de instalación se regeneró.

Psicología infantil D-30, 2026-12-02: la 071 creó una vista restringida que
obtiene la madre desde el expediente y muestra cada padre con su vínculo
biológico o legal, sin copiar identidades. Son datos actuales, no una fotografía
histórica. Se aplicó localmente tras respaldo en
`/tmp/new_horizons_antes_071_2668bcf145f24d58bff4ca901c1425f0.dump` y se
actualizó el esquema de instalación. D-29, D-31, D-32 y D-33 siguen pendientes
de implementación; el tratamiento del cónyuge requiere diseño específico.

Normalización D-28, 2026-12-02: la 070 se aplicó en la base local y al esquema
de instalación. Admite F, M, O o dato ausente en registros nuevos; no reescribe
códigos históricos y permite corregirlos. Respaldo local anterior a su aplicación:
`/tmp/new_horizons_antes_070_60dfafbb5bdb4ef3ad32737a53d742f3.dump`.

Normalización D-26, 2026-12-02: la migración 069 retiró de la base local las
tablas vacías `agresiones` y `ficha_atencion_agresion`, conservando
`tipo_violencia` y `ficha_atencion_tipo_violencia`. El cambio se bloquea si hay
datos o dependencias inesperadas. Respaldo previo local:
`/tmp/new_horizons_antes_069_4391ef507981454da980abf6a2d6c2dd.dump`.
El esquema base se regeneró sin la duplicación ni el archivo histórico D-24.

Normalización D-25, 2026-12-02: la migración 068 vincula cada categoría
directamente a `residencia`, conservando unicidad por categoría, auditoría y la
vista residencial; elimina el grupo `area_residencial` después de verificar que
no contiene datos. La base local se respaldó en
`/tmp/new_horizons_antes_068_929eb187fe60417ead33ad2a7fb8ecc9.dump`; el esquema
de instalación se regeneró. La 068 se detiene si encuentra grupos históricos.
Los consumidores que todavía usan la clave antigua requieren adaptación.

Normalización posterior, D-24: el esquema base de instalaciones nuevas excluye
`archivo_revision_documental`; la base local existente conserva su tabla y dos
estados históricos. La comparación de instalación nueva excluye esa tabla al
comparar con la base local; ninguna migración histórica se modifica.

Actualización posterior del 2026-12-02: se aplicó 064 en la base local con las
tablas de padres y agresores vacías, tras respaldo privado en
`/tmp/new_horizons_antes_064_2dd3b6d29baf4caa809c67d4fb36efa2.dump`. Una
persona relacionada se comparte entre padre y agresor; el DPI/CUI y cada vínculo
persona-niño-tipo tienen unicidad. Se conserva auditoría de identidad y rol.
`database/seeds/002_catalogos_iniciales.sql` prepara una parte de los catálogos
aprobados para instalaciones vacías, sin usuarios. El esquema base se regeneró.
065 completó los estados BORRADOR, CONFIRMADO y DESCARTADO en la base local.
066 agregó los 193 países miembros de la ONU aprobados, conservando la clave de
Guatemala y su geografía. El listado inicial equivalente está en el seed 003.
067 sustituyó el formulario como origen de la bitácora por expediente y área
obligatorios, tipo de acción obligatorio y un vínculo opcional de niño validado
contra el expediente. La autoría de captura coincide con el actor de auditoría.
Se mantuvo la columna de compatibilidad `formulario_id` como NULL sólo en la
vista; el código de captura antiguo requiere adaptación. Se respaldó la base en
`/tmp/new_horizons_antes_067_cab2968984a74e8d8f4e111f027d98f1.dump`.
La API de paternidad fue adaptada el 2026-12-05 a `persona_relacionada` y
`padre_nino.persona_id`; reutiliza DPI/CUI exactos, rechaza datos contradictorios
y mantiene la respuesta plana existente. La 064
rechaza tablas con datos; no es una migración de conciliación histórica. Las
observaciones siguientes describen el estado previo a esta actualización.

Actualización del 2026-12-02: se eliminó de la base local la única residencia
huérfana identificada, tras verificar que estaba vacía y respaldar la base en
`/tmp/new_horizons_antes_limpieza_c9b31e6fe15c49f49b85476e49fd6159.dump`.
El esquema provisional `database/schema/001_esquema_base.sql` se restauró sin
datos y se comparó con la base local. La reconstrucción con fixtures y migraciones
no coincide con ella: faltan campos y restricciones del catálogo de duración,
índices y triggers de auditoría, entre otros. Es necesario reconciliar esas
diferencias antes de considerar equivalentes las rutas de instalación y actualización.
Siguen pendientes la identidad compartida, catálogos, permisos y operación institucional.

Diagnóstico de sólo lectura, 2026-12-02 tras 063: 84 tablas, todas con clave
primaria; 52 vacías y ninguna restricción de PostgreSQL marcada como no validada.
`estado_formulario` contiene sólo `DESCARTADO`; `pais` sólo Guatemala;
`agresiones`, `parentesco`, `tipo_acompanante`, `rol`, `usuario` y `empleado`
están vacías. La residencia sin beneficiaria se eliminó posteriormente, como se
indica arriba. Los conteos no demuestran 3FN,
autorización efectiva ni disponibilidad de producción. La función de gestación
046 usa la ficha elegida para el período; debe contrastarse con la decisión de
obtener gestación de la ficha inicial. No se inspeccionó la base compartida.

Inspección de sólo lectura de PostgreSQL local, 2026-12-02: 83 tablas con clave
primaria y ninguna restricción marcada como no validada. La base conserva
`estado_revision_documento` y las tres columnas de revisión en `documento_area`,
y no tiene `archivo_revision_documental`: esto difiere de la migración 024, por
lo que no se debe asumir que fue aplicada en este ambiente. Hay cero documentos y
dos estados en el catálogo; preservar los estados conforme a 024 y comprobar
dependencias antes de cualquier ejecución. `v_hoja_evolutiva` todavía usa JOIN
interno a formulario y omite las entradas directas introducidas por 051. El
creador de ficha y el nombre de `padre_nino` admiten NULL. Estas brechas requieren
corrección y pruebas; la inspección no acredita 3FN ni el estado de Neon.

Actualización local posterior, 2026-12-02: la migración histórica 024 se ensayó
en una restauración desechable de la propia base y se aplicó localmente tras
respaldo privado; archivó dos estados y retiró el catálogo y columnas de revisión
que ya no corresponden al flujo documental aprobado. 052 corrigió la vista de
bitácora para ambos orígenes; 053 conserva etiquetas de ocupación y marca ocho
equivalencias y dos categorías ambiguas para revisión. Las tablas vacías siguen
teniendo usos o relaciones que requieren examen; estar vacías no autoriza retiro.

Actualización adicional: 054 y 057 exigen creador en fichas nuevas, lo derivan
del contexto auditado cuando no se proporciona y evitan vaciarlo; conservan
fichas históricas incompletas para revisión. 054 exige nombre en padres nuevos y
conserva históricos incompletos. 055 admite documentos y derivaciones por
expediente y área sin formulario; preserva los orígenes históricos y comprueba
versiones documentales del mismo expediente y área. 056 expone la ocupación
original y canónica para reportes con fotografía. 058 aplica las reglas de
municipio de origen y residencia acordadas; 059 y 060 conservan sólo el nivel
geográfico más específico y reconstruyen los niveles superiores desde catálogo.
Se adaptaron las lecturas de ficha y perfil que requerían jerarquía completa;
otros consumidores, permisos y la identidad autenticada real siguen pendientes.
La revisión 3FN también identificó que `padre_nino` repite los datos personales
por hijo. Se confirmó compartir una persona entre varios hijos y permitir los
vínculos biológico y legal simultáneos. El usuario confirmó compartir identidad
entre padre y agresor, unir por DPI/CUI exacto salvo datos contradictorios y
permitir homónimos sin DPI; falta diseñar y ejecutar la migración y revisar
conflictos sin cambiar las identidades históricas por inferencia.
La inspección local de 2026-12-02 no encontró padres ni agresores registrados.
El control `scripts/inspeccionar-identidades-local.cjs` sólo consulta cantidades
y distingue grupos unificables y conflictos; no crea ni fusiona personas. La
decisión posterior permite migrar grupos sin conflicto y dejar los demás en
revisión. No se ha cambiado todavía el esquema de identidad compartida.
061 retira el parentesco global vacío del agresor, conservando la relación por
ficha; se ensayó que detiene y revierte el retiro si hay valores históricos.
062–063 incorporan una vista restringida de conciliación: separa grupos que
requieren revisión, no expone nombre ni número de documento, identifica DPI/CUI
históricos sin tipo conforme a la decisión y excluye pasaportes y otros tipos.
Esta preparación no ha unido ni convertido las tablas de padre y agresor.
La inspección de índices locales no detectó índices exactamente equivalentes.
Se acordaron cuentas individuales propias con permisos por roles y objetivos
de pérdida y recuperación de una hora; su implementación y pruebas siguen
pendientes y no se acreditan mediante los ensayos locales.

| Tema | Estado técnico | Siguiente trabajo permitido |
| --- | --- | --- |
| Social | Cuenta con módulo backend y frontend propios, consultas TypeORM, ficha, listado, resumen, borrador, confirmación, descarte y vínculo dirigido a Documentos. | Mantener contratos y pruebas; la escritura de hoja evolutiva, riesgos estructurados y reglas institucionales sólo avanzan al resolver D-04 y D-05. |
| Legal | Variante propia integrada sobre el motor común de formularios. | Revisar operaciones simples de persistencia conforme a D-09, sin modificar contratos ni reglas institucionales no confirmadas. |
| Guardería | Cuenta con módulos propios y estructuras para responsables autorizados y paternidad. | Verificar el estado real de las migraciones 015 y 016 antes de desplegar; no ampliar permisos ni relaciones familiares sin decisión confirmada. |
| Documentos | El módulo común conserva carga, versión, anulación y asociación por formulario. | Resolver D-03 antes de asumir almacenamiento, enlaces, antivirus o ciclo de vida de producción. |
| Autenticación y autorización | El contrato local Bearer/JWT está sectorizado en repositorios de cuentas, sesiones y autorización; no equivale a sesión productiva. | Resolver D-02 y ejecutar el traspaso descrito en este documento; no introducir permisos, transporte o identidades inferidos. |
| Normalización de ficha inicial y bitácora | Migraciones 030–067 aplicadas en la base local; ficha canónica, fotografía, geografía, identidad y bitácora directa. | Adaptar consumidores de identidad y bitácora, revisar 3FN y conciliar la reconstrucción histórica con el esquema base. |

## Reconstrucción local del esquema — 2026-11-28

El script histórico `scripts/reconstruir-esquema-local.sql` no debe repetirse:
lo sustituyen las migraciones versionadas 034–044 y no refleja el esquema vigente.
Su alcance original estaba restringido a una base
local sin datos institucionales. No se ejecuta en Neon ni en un ambiente
compartido. La operación elimina las tablas heredadas `datos_generales_atencion`,
`hoja_evolutiva`, `referencia` y `apoyo_recibido`; elimina de Ficha Inicial las
referencias antiguas a apoyo y referencia; sustituye la relación múltiple de
etnia por `beneficiaria.etnia_id`; y traslada los vínculos de agresiones y
medios desde la persona agresora global hacia Ficha Inicial.

También crea el catálogo `tipo_accion_evolutiva`, agrega su referencia a
`entrada_evolutiva` y crea `derivacion_area` para registrar destino interno o
externo, motivo y fecha de las derivaciones posteriores. Conserva `accion` y
`contenido` como detalle libre de la bitácora. El script deja documentadas las
verificaciones previas y posteriores; su ejecución no reemplaza las migraciones
versionadas ni autoriza despliegue compartido.

### Auditoría estructural local — 2026-12-01

La base local contiene una reconstrucción manual posterior con `ficha_atencion`
como cabecera de registros `INICIAL` y `SEGUIMIENTO`, ocho tablas de esa familia
y seis tablas heredadas de `ficha_inicial`. El repositorio y las migraciones
027–029 aún consumen el modelo anterior; ninguna migración versionada reproduce
la reconstrucción manual. D-15 bloquea elegir la cabecera canónica sin
ratificación del responsable.

Los datos reportables del perfil —fecha de nacimiento, estado civil,
escolaridad, ocupación, etnia, nacionalidad, procedencia y residencia— viven
principalmente en el perfil vigente de `beneficiaria` y `residencia`, no en una
fotografía normalizada por ficha. Consultarlos directamente modificaría los
resultados históricos cuando el perfil cambie. El diseño pendiente debe separar
perfil vigente y fotografía de atención sin duplicar narrativas JSONB.

La revisión detectó catálogos de ocupación con duplicados semánticos, categorías
faltantes de relación del agresor, un modelo de `area_residencial` por columnas
opcionales, tres índices equivalentes en `ficha_atencion_seccion`, cinco tablas
heredadas sin clave primaria y una sección heredada huérfana. Ninguna tabla se
retira sólo por estar vacía: primero se migra o descarta explícitamente su
contenido sintético, se adaptan consumidores y se prueba la reconstrucción desde
una base desechable.

Avance posterior del 2026-12-01: 031 agrega baja/reactivación lógica y bloqueo
de borrado a las cinco relaciones de ficha y conserva su auditoría compuesta;
aplicada y verificada en la base local. La sección huérfana de ensayo se retiró
por autorización expresa. Siguen pendientes la consolidación de cabeceras y
consumidores, las fotografías históricas, la depuración de catálogos, las
relaciones residenciales múltiples y la retirada versionada del legado.

Avance adicional local: 032 expone categorías residenciales múltiples como una
vista sobre el modelo existente, sin duplicar sus datos. Es una adaptación de
lectura temporal, no una fotografía histórica ni la normalización física final;
no clasifica automáticamente el municipio como tipo de localidad. 033 retira
dos índices de sección sólo tras verificar que la restricción única los cubre.
Ambas migraciones se aplicaron a `new_horizons` local; la consolidación de
`ficha_atencion` y la adaptación de consumidores siguen pendientes.

Actualización posterior: 034 y 035 consolidaron la cabecera en la base local,
adaptaron los consumidores de ficha inicial y retiraron las tablas antiguas de
ficha que estaban vacías. La limpieza aborta ante datos o dependencias no
conciliadas; no elimina tablas de otras áreas. Permanecen pendientes la
normalización física de residencia y catálogos, las fotografías históricas,
la integración de autorizaciones y la depuración del resto del legado.

Avance adicional: 036–041 versionan el creador de la ficha, las estructuras
locales de gestión auditada, la nacionalidad vinculada a `pais`, las acciones
evolutivas y las derivaciones; retiran estructuras antiguas sólo si están vacías.
042 agrega una fotografía demográfica por ficha. La confirmación de ficha inicial
captura esa fotografía en la misma transacción, sin rellenar fotografías de
fichas históricas por inferencia. Se conserva el texto de nacionalidad y se pide
además seleccionar su país. 043 añade Municipio a la vista residencial cuando
existe municipio registrado. La fotografía de seguimientos, la captura histórica
de categorías residenciales, los indicadores y la autorización efectiva quedan
pendientes; la vista residencial sigue siendo una transición, no 3FN física.

Actualización posterior: 044 normaliza las categorías residenciales en filas,
conserva el identificador del área, admite varias categorías y un valor por
categoría, y captura su fotografía al confirmar la ficha inicial. La vista de
transición lee ahora esas filas. Los consumidores de beneficiarias se adaptaron
con baja y reactivación auditadas; la captura de categorías en ficha inicial y
las fotografías de seguimiento siguen pendientes de integración completa.

Avance adicional: 045 y 046 incorporan fuentes restringidas para mujeres por
período, hijas e hijos activos actuales y gestación, con fotografías disponibles
identificadas explícitamente. Son fuentes de datos, no reportes terminados ni
permisos productivos. Quedan por integrar la captura estructurada de acciones,
las fotografías de seguimientos y los reportes restantes. La autorización
efectiva continúa sujeta a D-02.

047 se aplicó localmente tras ensayo: distingue Hija, Hijo, Otro y Sin dato;
conserva el código original y deja sin clasificar los códigos no reconocidos.
El expediente es el vínculo común con la bitácora; la decisión posterior del
responsable reemplaza la selección de ficha por entrada. Quedan pendientes la
captura de acción y responsable, el acceso de toda el área y el tratamiento de
ocupaciones ambiguas. Se acordó que la profesional del área captura las acciones,
que los valores ambiguos se conservan para revisión sin asignar ocupación y que
«Otra» requiere descripción. La migración 048 y la captura inicial implementan
esta última regla al confirmar y conservan el detalle en la fotografía; continúa
pendiente normalizar equivalencias, revisar los valores ambiguos y adaptar la
bitácora y su autorización.

049 añade fuentes para desgloses con fotografía y primera atención histórica.
La primera atención se determina antes de filtrar el período; no se confunde con
la primera ficha dentro de ese período. Las fuentes aún deben integrarse en los
reportes finales y en el conteo de acciones; no resuelven la autorización D-02.

050 añade una fuente de acciones realizadas durante el período a expedientes
cuya primera atención histórica ocurrió en ese período. Conserva visibles las
entradas históricas sin tipo para conciliación y, de forma transitoria, obtiene
expediente y área a través del formulario. El equipo confirmó posteriormente
que la bitácora debe poder funcionar sin formulario confirmado: falta adaptar
esquema, captura, consultas, auditoría y esta fuente a ese vínculo directo.

051 incorpora un origen directo por expediente y área para las entradas nuevas,
sin alterar las entradas existentes vinculadas a formulario. Las dos formas son
excluyentes; la nueva exige tipo de acción y conserva auditoría. La fuente de
acciones reconoce ambos orígenes. Es una transición: la API, interfaz y vistas
anteriores aún requieren adaptación para crear y consultar entradas directas; la
autenticación y autorización productivas continúan sujetas a D-02.

## Traspaso técnico de Seguridad — 2026-12-04

El comportamiento local vigente quedó refactorizado sin cambiar su contrato:
JWT HS256 de 15 minutos, Bearer, sesión revocable en PostgreSQL, contraseña
Argon2id, cambio obligatorio y administración auditada de cuentas. El servicio
y los guards no acceden directamente a persistencia; repositorios separados
atienden cuentas, sesiones y autorización. No se añadió DDL ni se habilitó el
arranque productivo.

El trabajo del siguiente responsable está bloqueado por D-02 en las decisiones
de ciclo de sesión, transporte `HttpOnly`, CSRF, MFA, recuperación, intentos,
dispositivos y matriz final de permisos. Hasta resolverlas, no retirar el
bloqueo de producción de `src/main.ts`, no guardar tokens en nuevos consumidores
y no afirmar cobertura integral de autorización.

Después de confirmar D-02, el responsable debe:

1. Definir duración, renovación, concurrencia, rotación y revocación de sesiones.
2. Si se aprueban cookies, migrar coordinadamente backend, frontend, OpenAPI y
   Postman a `HttpOnly`, `Secure`, `SameSite`, prefijo `__Host-`, expiración y
   eliminación simétrica; incorporar protección CSRF y validación de origen.
3. Completar la matriz de permisos por rol, área, expediente, caso y estado,
   inventariar todos los controladores y probar denegación predeterminada.
4. Definir recuperación, MFA, códigos de un solo uso, dispositivos confiables,
   límite de intentos y respuesta ante bloqueo sin inferir proveedor externo.
5. Definir rotación de secretos, TLS, proxy u origen único, CSP, CORS y política
   de logs sin credenciales ni tokens.
6. Ejecutar pruebas HTTP/PostgreSQL de login, perfil, expiración, revocación,
   logout, cambio obligatorio, administración de cuentas, concurrencia y
   auditoría; registrar evidencia en `docs/VERIFICACION_CALIDAD.md`.

## Siguiente trabajo de Ficha Inicial para Reportes — 2026-12-04

La migración 119 incorpora las categorías `MUNICIPIO`, `MUJER` y
`DESCONOCIDO` para que el consolidado pueda exponerlas sin mezclarlas con
“Otro”. El siguiente responsable debe añadir esas opciones a los DTO, catálogos
de captura, validación y páginas correspondientes de Ficha Inicial, conservando
los códigos exactos y las relaciones normalizadas. Debe probar guardado de
borrador, confirmación, fotografía histórica y aparición en el consolidado.

Este trabajo no autoriza reclasificar registros existentes ni convertir valores
libres a las categorías nuevas por coincidencia textual. Cualquier migración de
datos históricos requiere inventario y decisión separada.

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


## Inventario del esquema consolidado — 2026-12-03

El esquema contiene 88 tablas, clasificadas una sola vez según su función principal. Una tabla vacía o todavía no integrada al backend no es por ello inútil.

- Personas y ubicación (11): `beneficiaria`, `beneficiaria_discapacidad`, `residencia`, `area_residencial_categoria`, `nino`, `persona_relacionada`, `padre_nino`, `agresor`, `empleado`, `documento_identificacion_beneficiaria`, `lugar_ocupacion`.
- Atención y ficha inicial (18): `ficha_atencion`, `ficha_atencion_foto_demografica`, `foto_categoria_residencial`, `ficha_atencion_seccion`, `ficha_atencion_motivo_consulta`, `ficha_atencion_objeto_agresion`, `ficha_atencion_sit_riesgo`, `ficha_atencion_situacion_socioeconomica`, `ficha_atencion_tipo_violencia`, `agresores_ficha_atencion`, `acompanante_ficha_inicial`, `valor_otro_ficha_inicial`, `ficha_objeto_otro`, `ficha_riesgo_otro`, `ficha_violencia_otra`, `foto_discapacidad`, `apoyo_previo_ficha`, `ficha_referencia_recomendada`.
- Fichas de área (13): `formulario_area`, `consulta_medica`, `ficha_guarderia`, `guarderia_responsable`, `ficha_legal`, `ficha_social`, `referencia_legal`, `psicologia_mujer`, `psicologia_mujer_conyuge`, `psicologia_mujer_foto_hijos`, `psicologia_mujer_foto_hijo`, `psicologia_ninez`, `psicologia_examen_mental`.
- Expediente y actividad (5): `expediente`, `asignacion_expediente`, `entrada_evolutiva`, `documento_area`, `derivacion_area`.
- Albergue (5): `activos_albergue`, `movimiento_albergue`, `evento_albergue`, `estancia_nino`, `movimiento_nino`.
- Seguridad y trazabilidad (9): `usuario`, `rol`, `permisos`, `recursos`, `rol_permisos_por_recurso`, `coordinacion_usuario`, `sesion_usuario`, `revision_registro`, `autorizacion_modificacion_ficha`.
- Catálogos y clasificación (27): `area`, `clasificacion_ocupacion`, `departamento`, `duracion_agresion`, `estado_civil`, `estado_formulario`, `estado_migratorio`, `etnia`, `idioma_atencion`, `motivo_consulta`, `municipio`, `nivel_estudio`, `objeto_agresor`, `ocupacion`, `origen_referencia`, `pais`, `parentesco_acompanante`, `referencia_externa`, `referencia_interna`, `relacion_agresor`, `situacion_riesgo`, `situacion_socioeconomica`, `tipo_accion_evolutiva`, `tipo_categoria_residencial`, `tipo_discapacidad`, `tipo_formulario`, `tipo_violencia`.

`clasificacion_ocupacion` es una relación de clasificación. Las fotografías y autorizaciones conservan funciones expresamente aprobadas. La base local conserva además `parentesco` y `archivo_revision_documental` por razones históricas; se excluyen de instalaciones nuevas. Este inventario no certifica por sí solo 3FN ni seguridad de producción.

## Auditoría y compactación de la reconstrucción 028–119 — 2026-12-05

Las 92 migraciones originales de este tramo formaban una reconstrucción
acumulativa y fueron sustituidas, por D-72, por siete migraciones activas
028–034. El inventario
reproducible está en `database/migrations/auditoria.json` y se regenera con
`node scripts/auditar-migraciones.cjs`. Clasifica cada archivo por creación,
alteración, retiro, datos y protección, conserva el SHA-256 de cada consolidado
y los 92 nombres/hashes de origen, y expone las operaciones SQL estáticas y
dinámicas auditadas.

La serie activa se organizó en siete responsabilidades: Ficha de Atención (028),
demografía y reportería (029), expediente, identidad y geografía (030), dominios
y vínculos de área (031), integridad e historia (032), datos estructurados fuera
de JSONB (033) y catálogos administrativos (034). Cada archivo conserva el orden
y las transacciones de sus componentes históricos para mantener las mismas
validaciones y detenciones de conciliación.

Los ciclos que requieren mayor atención al auditar son:

Los números 031–118 citados a continuación identifican los componentes
históricos registrados en el manifiesto, no archivos activos de la serie 028–034.

- La familia `ficha_inicial` se renombra condicionalmente a `ficha_atencion` en
  034. La 035 sólo elimina remanentes heredados vacíos; no fusiona filas.
- `hoja_evolutiva` se retira en 040. `entrada_evolutiva` atraviesa una etapa de
  convivencia y en 067 queda vinculada directamente a expediente y área.
- `derivacion_area` se crea en 041 ligada a formulario, admite ambos orígenes en
  055 y elimina `formulario_id` en 078. `documento_area` completa el mismo cambio
  en 079.
- `area_residencial_categoria` se crea en 044 sobre `area_residencial`; en 068
  se reutiliza vinculándola directamente a `residencia` y se retira
  `area_residencial`.
- La 031 puede crear condicionalmente `ficha_atencion_agresion` o su variante
  heredada. La 034 normaliza el nombre y la 069 elimina esa relación y el
  catálogo `agresiones`; `ficha_atencion_tipo_violencia` queda como vínculo
  canónico.
- La normalización catalogada de parentesco de Guardería introducida en 076 se
  revierte en 077 a relación declarada en texto. Es una reversión real dentro de
  la reconstrucción, no una estructura que deba conservarse en el modelo final.
- `estado_estudio`, `estado_albergue`, `tipo_acompanante` y
  `familiar_declarado` se sustituyen respectivamente por un booleano, una vista
  derivada, un modelo de acompañante por ficha y una fotografía de cónyuge.
- Desde 088 y especialmente entre 099–118, identidad, valores “otro”, relaciones,
  agresores, apoyo previo y referencias salen de JSONB. La 118 restringe
  `ficha_atencion_seccion.contenido` a narrativas; no debe volver a usarse como
  contenedor de campos relacionales.

El inventario consolidado detecta 82 tablas mencionadas por DDL, 30 reutilizadas
o transformadas dentro de la secuencia y 25 relaciones retiradas o remanentes
heredados sujetos a retiro. Tres relaciones pudieron crearse condicionalmente y
luego renombrarse o retirarse (`ficha_atencion_agresion`,
`ficha_inicial_agresion` y `ficha_inicial_objeto_agresion`). Esta conclusión
describe posibilidades del SQL condicional; no afirma qué rama se ejecutó en un
ambiente sin un registro de migraciones.

La auditoría ordenada tampoco reemplaza una bitácora de ejecución. Para certificar
un ambiente se requiere contrastar hashes aplicados y objetos PostgreSQL; la base
local revisada no dispone de tabla de historial, por lo que su estado sólo puede
validarse por equivalencia estructural y de catálogos.

## Adaptación del frontend a la normalización — 2026-12-05

Estado al cierre: completada para los contratos vigentes. Ficha Inicial usa
`paisEmisorId` en inicio, escritura y lectura; persiste demografía, salud,
discapacidad, agresores, motivos, violencia, riesgos, referencias y apoyo
previo en sus tablas normalizadas; y reconstruye esas relaciones al consultar
el borrador o la ficha confirmada. `ficha_atencion_seccion.contenido` conserva
únicamente las narrativas autorizadas. El asistente reconoce las secciones
guardadas aunque su JSON quede vacío, consume la categoría residencial
`MUNICIPIO` y no solicita los campos retirados por D-65.

La comprobación transaccional local recorrió las ocho páginas, confirmó la
ficha y revirtió todos los datos sintéticos. Evolución, Documentos y Albergue
ya consumen los vínculos descritos en la matriz; la seguridad productiva sigue
separada y pendiente de D-02.

La normalización consolidada modifica la representación persistida de Ficha
Inicial, bitácora, documentos y Albergue. La interfaz no debe inferir nuevos
campos ni construir consultas directas; primero debe consumir el contrato HTTP
que publique el backend. El trabajo se ordena de la siguiente forma.

| Prioridad | Módulo | Cambio de contrato o persistencia | Trabajo de frontend requerido |
| --- | --- | --- | --- |
| Crítica | Admisión / identificación | Inicio, lectura y guardado de página usan `paisEmisorId`. | Contrato unificado; tipos, carga y edición conservan el país emisor. |
| Crítica | Ficha Inicial | Los datos de demografía, salud, discapacidad, motivos, violencia, riesgos, agresores, referencias y apoyo previo salen de JSONB a relaciones y fotografías. | Esperar o integrar un DTO estructurado por sección. No enviar campos relacionales dentro de `ficha_atencion_seccion.contenido`; conservar allí solamente las narrativas aprobadas. |
| Crítica | Edición de Ficha Inicial | La lectura debe reconstruir todas las relaciones normalizadas, no sólo identificación, residencia, datos generales y salud. | Validar que al recargar una ficha se hidraten todas las secciones; no habilitar edición de una sección hasta que su respuesta sea completa. |
| Alta | Catálogos de Ficha Inicial | Etnia, ocupación y nivel de estudio son relaciones por ID y el catálogo distingue la opción «Otro/a» mediante su marcador. | Mostrar el campo de detalle según el marcador devuelto por catálogo, no comparando el valor literal provisional `OTRO_CATALOGO`. |
| Alta | Beneficiarias y admisión | La identificación se separa de `beneficiaria`: tipo, número, tipo libre y país emisor pertenecen a `documento_identificacion_beneficiaria`. | Retirar consumidores de `beneficiaria.cui`; usar el objeto documental del contrato y contemplar DPI/CUI, pasaporte, otro y sin documento. |
| Alta | Admisión | `estado_estudio` y `tipo_acompanante` ya no son catálogos vigentes. | Usar `estudiaActualmente` y acompañante por ficha con `parentescoAcompanante` y `otroParentescoAcompanante`; retirar peticiones y tipos heredados. |
| Media | Evolución | `entrada_evolutiva` se vincula a expediente y área, con acción obligatoria y niño opcional; no usa `formularioId`. | Revisar creación, filtros, tipos y pruebas para usar `expedienteId`, `areaId`, `tipoAccionCodigo` y `hijoId` opcional. |
| Media | Documentos | `documento_area` se vincula a expediente y área. | Eliminar dependencia de `formularioId` en carga, listado y navegación; comprobar permisos y alcance con la API final. |
| Media | Albergue | El estado se deriva de la estancia y la salida temporal exige exactamente un usuario interno o una persona externa. | Consumir `ACTIVA`/`FINALIZADA`, mostrar `personaAsignadaNombre` y definir, con el contrato de usuarios disponible, el selector de `usuarioAsignadoId` además de `personaExternaNombre`. |

### Dependencias y validación

El backend fija el DTO por sección normalizada y la interfaz no construye
consultas directas ni sustituye datos ausentes por valores predeterminados.

La prueba mínima por cada sección adaptada es: iniciar ficha, guardar borrador,
recargar, editar, confirmar y consultar la ficha confirmada. Debe cubrir además
la opción «Otro/a», ausencia de documento, acompañante, referencias, una o más
discapacidades, violencia/riesgo y errores de validación. Para Evolución,
Documentos y Albergue se prueban creación, listado y filtro usando los vínculos
nuevos, sin enviar identificadores heredados.
