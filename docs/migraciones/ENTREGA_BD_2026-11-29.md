# Entrega de migraciones — 29 de noviembre de 2026

## Alcance

Esta entrega incorpora las migraciones 025–029 a la rama principal consolidada.

El inventario completo comprende 27 migraciones, desde 003 hasta 029.

## Migraciones incorporadas

| Migración | Descripción |
|---|---|
| 025 | Registro del área Albergue y asociación de roles. |
| 026 | Identificación del usuario creador de Ficha Inicial. |
| 027 | Reconciliación de restricciones y funciones documentales. |
| 028 | Configuración de permisos institucionales de Ficha Inicial. |
| 029 | Estructura para coordinación y autorizaciones de modificación. |

## Validaciones realizadas

- Inventario de 27 migraciones y SHA-256 válidos.
- Ejecución correcta de las migraciones 025–029 sobre una copia de la base local.
- Verificación de roles institucionales y sus permisos.
- Verificación de la relación entre Ficha Inicial y usuario creador.
- Verificación de tablas, restricciones e índices de autorizaciones.
- Confirmación de que la estructura documental no contiene el antiguo flujo de revisión.

## Consideraciones de integración

Las migraciones 028 y 029 preparan la estructura de autorización,
pero NO implementan por sí solas el flujo funcional.

El backend todavía debe garantizar:

1. Consulta institucional de Ficha Inicial para los roles autorizados.
2. Confirmación exclusivamente por el usuario creador.
3. Modificación de fichas existentes únicamente con autorización.
4. Resolución de solicitudes por coordinadores del área correspondiente.
5. Consumo único de autorizaciones y validación de versiones.
6. Separación entre captura inicial y modificaciones posteriores.

IMPORTANTE: la migración 028 modifica permisos institucionales.
No debe desplegarse sobre una aplicación en uso sin coordinar
las correspondientes validaciones del backend.

## Limitaciones de las pruebas

Las migraciones se probaron sobre una copia de la base de desarrollo,
que ya contenía parte de las estructuras y datos institucionales.

No se ha validado la ejecución completa de 003–029 desde una
instalación nueva ni sobre todos los entornos del equipo.

Las migraciones 009 y 024 forman parte del historial consolidado;
no deben ejecutarse de manera aislada sobre una base ya reconciliada
sin verificar previamente su estado.

## Rama de entrega

integracion/migraciones-20261129

Esta rama entrega exclusivamente SQL, manifiesto y documentación,
sin incorporar el trabajo incompleto de Seguridad y Ficha Inicial.
