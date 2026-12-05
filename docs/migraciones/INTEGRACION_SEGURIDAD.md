# Integración de migraciones del módulo de Seguridad

## Estado de la entrega

El módulo de Seguridad se encuentra implementado y publicado en la rama:

`entrega/seguridad-20261204`

Commit principal: `8386c21`

Validaciones realizadas:
- 47 pruebas automatizadas aprobadas.
- 11 suites aprobadas.
- Compilación TypeScript sin errores.
- Pruebas de integración sobre una base PostgreSQL de validación.

Las migraciones exclusivas de Seguridad se encuentran publicadas en:

`entrega/migraciones-seguridad-20261204`

Commit principal: `81374ad`

## Migraciones de Seguridad

Las funcionalidades requieren cinco migraciones:

1. Control de intentos de autenticación.
2. Refresh tokens y administración de sesiones.
3. Recuperación de contraseñas.
4. Verificación de correo electrónico.
5. Limitación de solicitudes públicas.

## Conflicto de numeración

La rama principal contiene actualmente:

`025_valores_otros_reporteria.sql`

La rama institucional `integracion/migraciones-20261129`
contiene otras migraciones numeradas desde 025.

La rama exclusiva de Seguridad utiliza actualmente los
números 026–030.

Estas ramas no deben fusionarse simultáneamente sin
reconciliar la numeración y el manifiesto.

## Secuencia propuesta

Se recomienda evaluar la siguiente numeración:

- 003–025: migraciones existentes en main.
- 026–030: migraciones institucionales pendientes.
- 031–035: migraciones del módulo de Seguridad.

Esta secuencia es una propuesta de integración y
requiere revisión del equipo.

## Integridad y trazabilidad

Los archivos SQL deben conservar sus contenidos originales.

El manifiesto debe actualizarse con los nombres definitivos,
los hashes SHA-256 correctos y los antecedentes históricos.

El verificador oficial es:

`node scripts/verificar-migraciones.cjs`

Este verificador no ejecuta SQL ni comprueba automáticamente
el estado real de PostgreSQL.

## Base de datos

La implementación de Seguridad fue probada sobre:

`nh_validacion_migraciones_20261129`

En esa base existen las estructuras necesarias para Seguridad.

No se identificó una tabla de historial de migraciones
en los esquemas public y new_horizons.

Por tanto, antes de aplicar migraciones en otro entorno,
debe verificarse cuáles fueron ejecutadas previamente.

No se deben aplicar las migraciones directamente a la
base principal sin respaldo y validación previa.

## Orden recomendado de integración

1. Coordinar la numeración definitiva con el equipo.
2. Reconciliar el manifiesto y las equivalencias históricas.
3. Validar las migraciones sobre una base de pruebas.
4. Integrar las migraciones aprobadas.
5. Aplicarlas mediante el procedimiento acordado.
6. Integrar el Pull Request del código de Seguridad.
7. Verificar la configuración de correo y autenticación.

## Consideraciones pendientes

- Reconciliación definitiva con las migraciones institucionales.
- Validación de la secuencia completa en PostgreSQL.
- Configuración de variables de entorno para Brevo.
- Integración de las pantallas de recuperación y verificación
  de correo electrónico en el frontend.
