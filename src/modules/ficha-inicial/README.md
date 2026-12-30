# Ficha inicial

La ficha inicial es la entrada del proceso de admisión. Su creación genera en
una transacción la beneficiaria, el expediente y el borrador. Las ocho páginas
visibles guardan progresivamente los apartados institucionales; los rótulos
equivalentes del cierre comparten una sola narrativa persistida (D-22).

Las hijas e hijos se originan al guardar la página `familia`; el mismo `PATCH`
crea o actualiza sus registros estructurados dentro de la transacción de la
página. No existe una operación independiente para registrar hijos desde la
ficha.

La persistencia usa `ficha_atencion` y filtra `tipo=INICIAL`; las rutas públicas
`fichas-iniciales` se conservan. El descarte recibe la versión y admite omitir
el motivo; la 046 elimina los datos propios del borrador y conserva auditoría
mínima. No se consulta de nuevo la fila después de esa transición.

`GET /api/v1/beneficiarias/:id/ficha-inicial/resumen` permite abrir la ficha
desde el expediente con `crear:ficha_inicial`. Proyecta la cabecera mínima de
un borrador de la cuenta autora o de una ficha que la cuenta haya firmado,
siempre en un expediente activo. Prioriza el borrador propio y devuelve
`data: null` cuando no hay una ficha visible para esa cuenta. El perfil
compartido conserva su proyección básica.

Identificación resuelve `idiomaAtencion` y `estadoMigratorio` por nombre exacto
vigente del catálogo; nacionalidad declarada y país de nacionalidad son datos
independientes y no se deducen entre sí. La residencia recibe `colonia`,
`barrioPopular`, `asentamiento`, `zona`, `aldea`, `caserio`, `canton` y
`otroDetalleResidencial` como campos separados (D-21). Omitir un campo conserva
su valor; un detalle vacío lo inactiva conservando su historial. Cada categoría
se guarda también en la fotografía residencial de la atención. La interfaz debe
adaptar sus antiguos campos combinados antes de consumir este contrato.

Datos generales admite identificadores de catálogo y las etiquetas exactas
`estadoCivilDeclarado`, `etniaDeclarada`, `ocupacionDeclarada` y
`nivelEscolaridadDeclarado`. Si llegan etiqueta e identificador, deben coincidir.
Los detalles de Otra/Otros se guardan en la fotografía; al cambiar a otra opción
se limpia su detalle vigente. La reapertura devuelve identificadores y etiquetas.
No se crean ni equiparan opciones de catálogo desde la captura.

En Referencias y apoyo, un arreglo vacío en `apoyo-recibido.externas` retira
la referencia externa vigente y conserva su historial. La consulta de la ficha
devuelve `sinReferenciaExterna` para distinguir «Ninguna» de un campo sin
selección registrada.

D-34 y la migración 061 amplían la captura de Violencia y Referencias.
`motivo-consulta.seleccion` admite un motivo, con `otroMotivo` para «Otro».
`tipos-violencia.seleccion` y `objetos-agresion.seleccion` admiten varios
valores, con el detalle `otra` cuando se elige «Otra». `referencias.origenes`
admite varios valores ordenados y `referencias.otroOrigen` guarda el detalle
de «Otro». Se acepta `referencias.origen` en los clientes anteriores y la
lectura lo devuelve con el primer origen. `referencias.referenciasInternas`
y `apoyo-recibido.externas` también admiten varios valores. El detalle
`apoyo-recibido.otraExterna` corresponde a la opción externa «Otra».

Riesgo guarda `tiempoAgresion` en el catálogo de duración y `otroPeriodo` en la
cabecera. Sus opciones aprobadas son Varios días, Varios meses, Varios años y
Otro (D-23, migración 050). `vinculosAgresores` admite una selección exacta y
actualiza la relación de la persona ya capturada en Familia; no crea una identidad
sin nombre. `otroVinculoAgresor` corresponde a la opción Otra relación.

Las narrativas del cierre usan `analisis-riesgo.analisis` (Historia del último
episodio), `plan-seguridad.plan` (Plan de seguridad inmediato),
`entrevista-inicial.detalle` (Evaluación del estado actual),
`seguimiento.detalle` y `observaciones.detalle`. Los alias de escritura
`episodio-reciente.relato` y `evaluacion.detalle` se llevan al destino canónico;
si llegan textos diferentes para el mismo destino, se rechaza toda la página.
Seguimiento permanece en el JSONB de `ficha_atencion_seccion` mediante la 049;
no genera entradas evolutivas. `observaciones.entrevistador` se devuelve desde
la cuenta creadora y es de solo lectura.

Omitir un campo permite completar progresivamente el borrador. Los textos
narrativos omitidos se conservan; un texto vacío los limpia. Las selecciones
relacionales vacías retiran la selección actual preservando el historial.
No se exige completitud de reportería al guardar un borrador (D-04); esa
comprobación pertenece a la confirmación integral. Se aceptan SI/NO y true/false
como textos o booleanos en estudio, alfabetismo y enfermedad permanente.
Los campos desconocidos se rechazan con error público y rollback completo.

La lectura del contrato vive en `lectura-ficha.repository.ts`; el repositorio
principal coordina estado, versión, hijos y la transacción. Los adaptadores de
demografía, identificación, relaciones sociales, agresores/referencias,
selecciones y riesgo comparten el mismo `EntityManager` de escritura.

El proveedor automático no está registrado mientras no se integre su actor
autorizado conforme a D-16. El actor técnico de pruebas no constituye esa
autorización. La captura estructurada previa a confirmación está verificada en
PostgreSQL desechable. Quedan fuera la confirmación integral, los permisos de
Seguridad, la integración del cliente y el despliegue de 047–050. Las pruebas
locales no acreditan esos recorridos ni todos los escenarios históricos.
