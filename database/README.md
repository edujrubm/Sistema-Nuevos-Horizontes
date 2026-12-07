# Base de datos

La aplicación trabaja contra el esquema PostgreSQL `new_horizons` ya aprobado. Incorporar bajo `database/migrations/` una copia exacta de cada script SQL aplicado al servidor.

```text
database/migrations/
├── 003_persona1_soporte_operativo.sql
├── 004_ninos_estado_operativo.sql
├── 005_ficha_inicial_borrador_unico.sql
└── 006_nino_cui_unico.sql
```

No usar sincronización automática del ORM. Un script aplicado no se edita ni se vuelve a ejecutar; el cambio posterior se expresa como una nueva migración.

El repositorio contiene las migraciones anteriores como evidencia versionada,
pero su presencia no confirma que una base remota específica las tenga
aplicadas. Consultar `../docs/DECISIONES_Y_DUDAS.md` y verificar el ambiente
antes de tomar una decisión de despliegue o asumir el estado de PostgreSQL.

El inventario vigente y sus equivalencias están en migrations/manifest.json.
La normalización del 24 de noviembre conserva los nombres y hashes originales
como procedencia y mantiene el orden ejecutable. No volver a ejecutar un renombre
como si fuera una migración nueva. Consultar migrations/README.md y ejecutar el
verificador sin conexión antes de coordinar una actualización con el encargado.

Las instalaciones nuevas deben consumir el plan producido por
`node scripts/listar-migraciones-instalacion.cjs`; no deben ejecutar un glob de
todos los SQL porque el inventario conserva scripts históricos sustituidos.

## Semillas de capacitación

Las semillas no son migraciones ni se ejecutan al iniciar la aplicación.
Ejecutarlas en orden: `002_roles_capacitacion.sql`,
`003_matriz_permisos_aprobada.sql` y, sólo cuando exista una cuenta auditora,
`001_persona1_datos_sinteticos.sql`. Todas exigen confirmar el nombre exacto de
la base; la semilla de expedientes también exige el usuario actor:

```bash
psql -v ON_ERROR_STOP=1 -v base_objetivo=NOMBRE_BD \
  -f database/seeds/002_roles_capacitacion.sql
psql -v ON_ERROR_STOP=1 -v base_objetivo=NOMBRE_BD \
  -f database/seeds/003_matriz_permisos_aprobada.sql
psql -v ON_ERROR_STOP=1 -v base_objetivo=NOMBRE_BD \
  -v actor_usuario=USUARIO_ACTIVO \
  -f database/seeds/001_persona1_datos_sinteticos.sql
```

La matriz estática no reemplaza los controles de ámbito, caso, autoría,
referencia, vigencia, estado o autorización de corrección. No usar estas
semillas para resolver el primer administrador ni incorporar contraseñas,
hashes utilizables, correos o documentos de identidad al repositorio.
