# Migraciones SQL

La API no aplica scripts al arrancar: synchronize y migrationsRun permanecen
desactivados. El esquema base institucional aprobado se prepara por separado;
las migraciones incrementales de este directorio van de 003 a 066.

La 066 incorpora Trata, Misoginia y Femicidio al catálogo de tipos de violencia.

La 065 concede consulta de movimientos a Coordinación y al personal de
Albergue, y conserva la lectura de roles con gestión previa de movimientos.

La 064 concede al trabajador de Albergue la capacidad vigente de consulta de
estancias para el dashboard; la matriz inicial también incorpora esta asignación.

La 063 incorpora «Madre» e «Hija/o» al catálogo general de parentesco sin duplicar opciones existentes. Persona enlace consume ese catálogo y conserva la casilla «Otro».

La 062 permite retirar el acompañante del borrador conservando su auditoría. La fila vacía se trata como ausencia al confirmar y en los avisos de DPI.

La 061 conserva varios orígenes de referencia y añade el detalle «Otro» al motivo de consulta. Las fichas históricas conservan el origen registrado en la cabecera.

La 060 permite declarar «Sin documento» en la fotografía de la persona agresora y guardar las declaraciones «Ninguna» en discapacidad y «Otro» en relación con la persona enlace. Conserva los valores históricos.

La 059 aplica D-34: permite municipios de origen de cualquier departamento de
Guatemala y conserva la validación de que país, departamento y municipio
pertenezcan a la misma jerarquía geográfica.

La 057 aplica D-23: carga los cuatro períodos de agresión aprobados cuando faltan,
sin modificar opciones ni referencias existentes. El manifiesto reconoce los
nombres 047–050 usados anteriormente por estos cuatro scripts de Admisión.

La 056 aplica D-22: permite `seguimiento.detalle` como JSONB narrativo de la
Ficha Inicial. No crea entradas evolutivas ni modifica textos existentes.

La 055 aplica D-19: la fecha única de apoyo previo se guarda en la columna
histórica `fecha_inicio`; se conserva `fecha_fin` sin exigirla ni alterarla.

La 054 implementa D-17: como máximo un documento DPI/CUI por beneficiaria.
Se detiene si existen varios, sin elegir ni borrar registros. Conserva los
documentos alternativos y no impone unicidad global del número entre personas.

La 045 permite reutilizar un correo en cuentas históricas inactivas y limita
las fuentes generales de mujeres y primera atención a fichas iniciales
confirmadas. No completa por sí sola el tablero ni los controles de acceso.

La 046 implementa D-16. La transición del borrador inicial a `DESCARTADA`
elimina sus datos propios y conserva un evento mínimo en `revision_registro`.
La operación manual requiere una creadora activa y contexto de auditoría.
La instalación se detiene ante beneficiarias sin inicial vigente. Ante una
dependencia protegida, PostgreSQL revierte el descarte completo. El servicio
automático requiere integrar su autorización antes de desplegar este flujo.

Las migraciones 047 y 048 conservan los hashes de los scripts de asignaciones
ya aplicados en el ensayo de Seguridad. En un ambiente con esas estructuras
se debe conciliar el historial contra los hashes antes de ejecutar novedades.
La 049 incorpora la autorización de Administración adicional vigente sin
cambiar el rol principal ni las asignaciones existentes.
La 050 registra el área de destino en nuevas derivaciones internas.
Las filas históricas sin destino validado no conceden acceso.
La 051 registra la firma al confirmar con la cuenta y fecha de la base.
Conserva la evidencia histórica y bloquea nuevos vínculos de firma a documentos.

Para una instalación vacía, obtener siempre el orden ejecutable con:

```sh
node scripts/listar-migraciones-instalacion.cjs
```

El inventario conserva `025_area_albergue.sql` y
`029_autorizaciones_ficha_inicial.sql` como evidencia histórica, pero no los
ejecuta en una instalación limpia: sus estructuras finales están sustituidas,
respectivamente, por `042_integridad_historia_consolidada.sql` y
`038_ficha_atencion_consolidada.sql`. Ejecutar todos los archivos mediante un
glob recrea contratos incompatibles y no es un procedimiento admitido.

## Inventario y cambios de nombre

La normalización autorizada por Eduardo el 24 de noviembre de 2026 conserva el
orden lexicográfico histórico completo y elimina sus colisiones numéricas.
Los 21 SQL históricos conservan su contenido ejecutable. En el archivo de campos
complementarios se corrigió exclusivamente el comentario de cabecera que nombraba
la antigua distribución personal; no se cambia ninguna sentencia de ese script.
El resto de SQL históricos permanece byte por byte igual a la versión base.
Los futuros cambios de esquema requieren un SQL nuevo: no reescribir uno aplicado.

manifest.json registra nombres actuales, anteriores y SHA-256 exactos. Incluye
los nombres propuestos en el PR 36, sustituido por esta entrega. Los nombres
anteriores sólo documentan procedencia; no son módulos ni scripts adicionales.
Los comentarios numéricos internos de otros SQL históricos conservan su texto
original; el orden operativo vigente es el del manifiesto y los nombres actuales.

| Archivo vigente                                | Procedencia                                                                                                              |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `003_persona1_soporte_operativo.sql`           | Sin nombre anterior distinto                                                                                             |
| `004_ninos_estado_operativo.sql`               | Sin nombre anterior distinto                                                                                             |
| `005_ficha_inicial_borrador_unico.sql`         | Sin nombre anterior distinto                                                                                             |
| `006_nino_cui_unico.sql`                       | Sin nombre anterior distinto                                                                                             |
| `007_estado_formulario_descartado.sql`         | Sin nombre anterior distinto                                                                                             |
| `008_formularios_campos_complementarios.sql`   | Consultar equivalencias en el manifiesto                                                                                 |
| `009_documentos_integracion.sql`               | Consultar equivalencias en el manifiesto                                                                                 |
| `010_sesiones_usuario.sql`                     | Consultar equivalencias en el manifiesto                                                                                 |
| `011_albergue_trazabilidad.sql`                | Consultar equivalencias en el manifiesto                                                                                 |
| `012_habilitar_usuarios.sql`                   | Consultar equivalencias en el manifiesto                                                                                 |
| `013_usuario_estado_operativo.sql`             | Consultar equivalencias en el manifiesto                                                                                 |
| `014_auditoria_estado_usuarios.sql`            | Consultar equivalencias en el manifiesto                                                                                 |
| `015_guarderia_responsables.sql`               | Consultar equivalencias en el manifiesto                                                                                 |
| `016_padre_nino.sql`                           | Consultar equivalencias en el manifiesto                                                                                 |
| `017_usuario_empleado_unico.sql`               | Consultar equivalencias en el manifiesto                                                                                 |
| `018_albergue_estado_inactivo.sql`             | Consultar equivalencias en el manifiesto                                                                                 |
| `019_auditoria_creacion_usuarios.sql`          | Consultar equivalencias en el manifiesto                                                                                 |
| `020_restringir_restablecimiento_usuarios.sql` | Consultar equivalencias en el manifiesto                                                                                 |
| `021_cambio_contrasena_obligatorio.sql`        | Consultar equivalencias en el manifiesto                                                                                 |
| `022_ficha_inicial_descarte_logico.sql`        | Consultar equivalencias en el manifiesto                                                                                 |
| `023_catalogo_geografico_guatemala.sql`        | Consultar equivalencias en el manifiesto                                                                                 |
| `024_retirar_revision_documental.sql`          | Sin nombre anterior distinto                                                                                             |
| `025_area_albergue.sql`                        | Anteriormente `007_area_albergue.sql`. Registra el área institucional Albergue y asocia sus roles.                       |
| `026_creador_ficha_inicial.sql`                | Basada en `015_creador_ficha_inicial.sql`. Registra al usuario creador de cada ficha inicial, su clave foránea e índice. |
| `027_reconciliacion_documental.sql` | Reconciliación de columnas, restricciones y funciones documentales sin reintroducir la revisión retirada. |
| `028_permisos_ficha_inicial.sql` | Permisos institucionales de consulta, registro, confirmación y gestión de solicitudes de corrección. |
| `029_autorizaciones_ficha_inicial.sql` | Coordinación de usuarios y registro de autorizaciones para modificar fichas iniciales. |

Las migraciones 025 y 026 incorporan cambios desarrollados previamente
en la rama de autenticación. En la base de datos local de desarrollo
estos cambios ya existen y fueron comprobados el 25 de noviembre de 2026.

La migración 026 incorpora una comprobación de existencia de la
restricción de clave foránea, por lo que su contenido difiere de
la migración histórica 015.

No se deben reaplicar automáticamente las migraciones históricas
ni ejecutar las nuevas sin verificar previamente el estado del ambiente.

## Verificación sin ejecutar SQL

Ejecutar desde la raíz:

```sh
node scripts/verificar-migraciones.cjs
node scripts/verificar-migraciones.cjs --aplicadas registro-del-ambiente.json
```

El primer comando valida archivos, hashes y secuencia; no certifica la BD.
El segundo compara un registro aportado por el encargado, con este formato:

```json
{
  "aplicadas": [
    {
      "archivo": "nombre-completo.sql",
      "sha256": "hash-de-los-bytes-aplicados"
    }
  ]
}
```

Incluir sólo las migraciones incrementales de este directorio (003 en adelante).
Un registro por número solamente no permite resolver colisiones históricas.
El verificador rechaza nombres/hash desconocidos y una misma migración registrada
dos veces con distintos nombres. Reconoce las equivalencias sin recomendar
reaplicar el SQL. No conecta a PostgreSQL ni ejecuta comandos de migración.

## Antes de aplicar en un ambiente compartido

1. Identificar ambiente, respaldo y ventana de intervención. Cualquier integrante puede aplicar la migración aprobada a Neon; quien la ejecute asume el registro completo de la operación.
2. Cotejar su registro real con el manifiesto y comprobar los objetos existentes.
3. Si un nombre anterior ya se aplicó, NO ejecutar su renombre. No cambiar registros
   operativos automáticamente ni volver a lanzar todo el directorio.
4. Si el historial es incompleto, verificar el esquema con el encargado antes de
   decidir qué falta; la salida del verificador no sustituye esa inspección.
5. Ejecutar únicamente el SQL faltante aprobado. Una migración aplicada no se
   vuelve a ejecutar por otra persona.

## Bitácora obligatoria de Neon

Cada aplicación, intento fallido o reversión de una migración en Neon se registra
de inmediato en `docs/HISTORIAL_DOCUMENTAL.md`; no crear un Markdown por ambiente
ni guardar secretos en la bitácora. Añadir la entrada al inicio de `## Entregas`
con esta información:

```md
### AAAA-MM-DD — Migración Neon: <archivo>

- Ambiente: identificador no sensible del proyecto/base Neon.
- Responsable: persona que ejecutó la operación.
- Momento: AAAA-MM-DD HH:MM `America/Guatemala`.
- Origen: rama y commit revisados.
- Migración: archivo y SHA-256 de `manifest.json`; indicar si existen nombres históricos equivalentes ya aplicados.
- Previo: respaldo o referencia verificable, ventana y resultado de `node scripts/verificar-migraciones.cjs`.
- Resultado: aplicada | no aplicada | fallida | revertida; incluir el error resumido si corresponde, sin secretos ni datos personales.
- Verificación posterior: tablas, funciones, triggers, índices y catálogos afectados, con el resultado de la comprobación.
- Incidencias y siguiente acción: ninguna o acción aprobada; nunca reaplicar ni editar un script histórico como corrección.
```

La bitácora acredita la operación, pero no reemplaza la revisión del esquema
real ni el manifiesto. Consultar la resolución D-01 para la regla vigente.

## Retiro de revisión documental

024 requiere la integración documental vigente (009 en este inventario).
Archiva los valores de las tres columnas retiradas y su catálogo en
archivo_revision_documental, fuera del modelo/API de trabajo. Conserva PDFs,
versiones, autores y auditoría. No reconstruye tablas de otros módulos.
Se ejecuta una sola vez, transaccionalmente y sin CASCADE: una dependencia externa
inesperada provoca rollback. Requiere bloqueo exclusivo de documento_area;
planificar la ventana y conservar el respaldo hasta verificar el resultado.
No usar una supuesta reversión que borre documentos o el archivo histórico.
