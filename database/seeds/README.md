# Datos de desarrollo

Los datos de demostración nunca se ejecutan contra producción y no incluyen información personal real.

D-24 actualiza la matriz de `003_matriz_permisos_aprobada.sql` con la capacidad existente `consultar:fichas_area` para Coordinación de Guardería y Albergue. En un ambiente autorizado con el catálogo de la 002, volver a ejecutar la 003 mediante `psql` con `-v base_objetivo=NOMBRE_BD` incorpora las asignaciones nuevas de forma idempotente.

## Laboratorio local para Swagger

Con el manifiesto instalado y el esquema sin cuentas, ejecutar `pnpm build:api` y después `node --env-file=.env scripts/semilla-laboratorio.cjs NOMBRE_BASE CARPETA_PRIVADA_NUEVA`. El nombre debe coincidir con `DATABASE_NAME` y la conexión debe apuntar a loopback en modo `development` o `test`. La carpeta padre de la salida debe existir fuera de Git.

El ejecutor carga catálogos, matriz y una cuenta sintética `qa.<código_del_rol>` para cada uno de los 22 roles aprobados. Registra a la primera cuenta administrativa ficticia como actor de su alta exclusivamente en el laboratorio vacío. Conserva la auditoría y guarda las contraseñas generadas en `credenciales-demo.json` dentro de la carpeta privada. Para repetir el lote, usar la misma carpeta.

La semilla 001 crea cinco expedientes sintéticos. La 005 agrega el caso asignado con derivaciones, responsables, formularios, referencias, movimiento y estancia de Albergue, y un caso sin asignaciones para comprobaciones negativas. El ejecutor completa confirmaciones compatibles, una solicitud de corrección y un PDF mediante los servicios del sistema. Las sesiones y los registros de intentos y recuperación corresponden a la ejecución de sus rutas. El procedimiento institucional de primera administración sigue en D-02.

La semilla 006 agrega el historial de Coordinación por área para D-24. Usa los dos expedientes confirmados de la 005 y prepara dos autorías, un borrador ajeno y un expediente de control para Guardería. Las cinco cuentas secundarias `qa.d24.*` registran autoría y firma de los datos sintéticos. El lote de inicio de sesión conserva las 22 cuentas originales. La carga de D-24 prepara un historial para las pruebas de consulta y conserva las restricciones y la auditoría de PostgreSQL.

En un laboratorio ya sembrado, ejecutar `node --env-file=.env scripts/semilla-laboratorio.cjs NOMBRE_BASE CARPETA_PRIVADA --solo-d24` para cargar o repetir únicamente esta ampliación. El inicializador confirma el nombre de la base y la conexión local.
