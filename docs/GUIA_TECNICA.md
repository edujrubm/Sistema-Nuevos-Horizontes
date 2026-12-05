# Guía técnica vigente

## Arquitectura actual

El repositorio contiene dos aplicaciones coordinadas:

- `src/`: API NestJS, organizada por módulos, controladores, servicios y repositorios.
- `frontend/`: aplicación React con Vite; utiliza React Router, TanStack Query, React Hook Form y Zod.

La API se publica bajo `/api/v1`. Los controladores validan y traducen HTTP; no deben contener SQL. Los errores públicos se rigen por el [contrato de errores](CONTRATO_ERRORES_API.md).

## Persistencia

PostgreSQL es la autoridad de integridad. TypeORM se usa para configuración,
entidades, repositorios y transacciones; existen consultas SQL parametrizadas
para operaciones que dependen de JSONB, CTE, bloqueos, auditoría o proyecciones
complejas. Esto no autoriza SQL en controladores ni interpolar datos de usuario.

Las consultas crudas nuevas deben vivir en un repositorio o adaptador de
infraestructura, usar parámetros y quedar cubiertas por una prueba relevante.
Las consultas existentes directamente en servicios se deben mover de forma
gradual, sin reescribirlas en bloque ni cambiar su semántica.

Una vista de PostgreSQL sólo se incorpora cuando representa una proyección
estable usada por consumidores identificados, elimina lógica repetida y cuenta
con una prueba contra PostgreSQL. La vista debe ser consultada por la aplicación
o por un reporte aprobado desde la misma entrega; no se crean vistas preventivas
sin uso real. Los filtros variables continúan parametrizados en el repositorio.
Una vista materializada exige además una decisión explícita sobre actualización,
tolerancia a datos desfasados y operación del refresco.

## Herramientas y uso obligatorio

| Necesidad | Herramienta | Cómo usarla |
| --- | --- | --- |
| Leer un registro simple por clave, filtrar y paginar | Repositorio TypeORM (`find`, `findOne`, `findAndCount`) | Usar entidades, tipos y opciones TypeORM; nunca concatenar valores recibidos desde HTTP. |
| Crear, actualizar o eliminar lógicamente una entidad simple | Repositorio TypeORM (`create`, `save`, `update`) | Validar con DTO, aplicar autorización en el servicio y registrar auditoría en la misma transacción cuando corresponda. |
| Coordinar varias escrituras | `DataSource.transaction(...)` o `QueryRunner` de TypeORM | Ejecutar todas las escrituras y la auditoría usando el mismo `manager`; no mezclar repositorios globales dentro de esa transacción. |
| JSONB, CTE, funciones PostgreSQL, bloqueos o proyecciones complejas | SQL parametrizado mediante `manager.query(sql, parametros)` en un repositorio | Documentar por qué TypeORM no expresa la operación con claridad, usar parámetros posicionales y probar contra PostgreSQL real. No usar interpolación de datos de usuario. |
| Proyección estable repetida por varios consumidores | Vista PostgreSQL creada mediante una migración aprobada | Identificar consumidores, usarla en la misma entrega y probar su semántica. No sustituye los parámetros de filtros variables ni se crea sólo para reducir líneas de código. |
| Cambiar tablas, funciones, triggers, índices o catálogos | Archivo SQL nuevo en `database/migrations/` | Numerar el script, no editar uno aplicado, revisar el ambiente y ejecutarlo sólo con autorización. |
| Consultar o probar la API | Postman o Newman | Usar únicamente datos sintéticos y el ambiente local autorizado; no dirigir colecciones que escriben datos a Neon compartido o producción. |
| Verificar una modificación | `pnpm run check` | Ejecutarlo desde la raíz antes de abrir un pull request; si toca PostgreSQL, añadir la prueba específica contra una base preparada. |

No utilizar `synchronize`, `migrationsRun`, SQL desde un controlador ni comandos
destructivos contra un ambiente compartido para resolver una diferencia de
esquema.

## Legibilidad del código

Los umbrales de tamaño del backend están en
`docs/contexto/backend/AGENTS.md`. Son una señal para revisar y mejorar el
diseño, no reglas mecánicas que obliguen a separar una transacción, una consulta
cohesiva o un contrato legible. Antes de dividir, comprobar que el cambio mejora
la responsabilidad, los nombres, las pruebas y la trazabilidad.

Todo código no evidente debe explicar con comentarios breves y profesionales su
intención, invariante, decisión técnica o significado de una variable relevante.
No comentar cada línea ni repetir el nombre de una función; preferir nombres
claros y comentarios que expliquen el motivo de la decisión.

Las migraciones están en `database/migrations/`. `synchronize` no sustituye una
migración. Verificar qué scripts se aplicaron en el ambiente destino es parte
del despliegue. En particular, no se debe suponer que una función de PostgreSQL
referenciada por el código existe en Neon sólo porque aparezca en un archivo de
migración.

## Estados y datos sensibles

Los estados de formularios vigentes en el código incluyen `BORRADOR`,
`CONFIRMADO` y `DESCARTADO`; las transiciones de negocio que aún no están
acordadas se mantienen en el registro de decisiones. No se elimina físicamente
la información clínica, de formularios ni de auditoría para resolver un flujo
de negocio.

Los documentos privados no se sirven desde directorios públicos. El proveedor
de almacenamiento, retención y operación de producción sigue pendiente de
decisión.

## Verificación local

Con las variables de entorno locales configuradas:

```bash
pnpm install --frozen-lockfile
pnpm run check
pnpm run test:core
```

`pnpm run check` valida tipos, pruebas y compilación de ambas aplicaciones. No
ejecutar migraciones de manera automática contra una base compartida: revisar
primero su estado y alcance.

## Cuentas de demostración (ejecución manual)

Este inicializador no es una migración ni se ejecuta al iniciar/desplegar la API.
Sólo crea once usuarios `demo.*` y sus empleados ficticios; no modifica usuarios
existentes ni crea roles o permisos. Requiere Node 24, dependencias instaladas,
backend compilado y una BD con las migraciones necesarias ya revisadas por el
encargado. Sólo admite `NODE_ENV=development` o `test`. No funciona en producción.

1. Ejecutar `pnpm build:api`. Configurar `DATABASE_*` en un `.env` privado.
2. Consultar los roles reales, sin escribir:
   `node --env-file=.env scripts/usuarios-demo.cjs catalogo`.
3. Copiar `scripts/usuarios-demo/roles.example.json` fuera del repositorio.
   Para cada cuenta, completar `rolId`, `tipoRolEsperado` y
   `areaIdEsperada` (ID como texto, o `null` si el rol no tiene área).
   Copiar los valores exactos del catálogo. El operador debe comprobar que el
   perfil corresponde a su rol institucional: el script verifica ID, código y
   área, pero no inventa equivalencias entre nombres de roles.
4. Validar la asignación sin escribir:
   `node --env-file=.env scripts/usuarios-demo.cjs verificar --roles C:\Privado\roles.json`.
5. Crear con el ID de un administrador activo que tenga `crear:usuarios`,
   confirmando el nombre exacto de la BD. La carpeta padre de salida debe existir;
   la carpeta de lote debe ser nueva y estar fuera de cualquier repositorio:

```powershell
node --env-file=.env scripts/usuarios-demo.cjs crear --roles C:\Privado\roles.json --actor ID_ADMIN --confirmar-base NOMBRE_BD --salida C:\Privado\lote-demo
```

Reemplazar las rutas e identificadores por los del ambiente; los ejemplos no
incluyen credenciales reales. La salida muestra sólo cantidad, ruta del JSON privado y si
se repitió el lote. La carpeta queda restringida al usuario del sistema operativo
que lo ejecuta. `credenciales-demo.json` contiene las contraseñas: conservarlo
privado, no subirlo ni proyectarlo en público. El inicializador no genera PDF.

Si se entregó una tabla privada de contraseñas, añadir al comando de creación
`--credenciales C:\Privado\usuarios-demo-preparados.json`. Ese archivo debe
estar fuera de Git y contener un objeto con `cuentas`, una lista de once objetos
`{ "usuario": "demo.…", "contrasena": "…" }`: las once cuentas aprobadas,
claves distintas de 24 caracteres usando letras, dígitos, guion o guion bajo.
El script importa esas claves sin cambiarlas; sin esa opción genera claves
aleatorias. No transcribir claves al código ni incorporarlas al PR.

Las cuentas son: `demo.admin`, `demo.direccion`, `demo.admision`, `demo.legal`,
`demo.social`, `demo.medicina`, `demo.psicologia`, `demo.guarderia`,
`demo.albergue`, `demo.captura.legal` y `demo.apoyo.guarderia`.
El JSON confirmado registra los permisos de la matriz de la BD destino;
no prueba que todos los controles por área/caso estén implementados.
Se respeta el valor institucional por defecto de cambio de contraseña.

Todas las altas y su auditoría ocurren en una sola transacción. Un conflicto,
rol ausente, asignación incompatible o cuenta parcial cancela la operación.
No se sobrescribe ni se adopta una cuenta anterior. Repetir el comando exige
la misma asignación, destino y carpeta original y verifica las contraseñas.
Si falla después de intentar confirmar, conservar la carpeta con estado
`PENDIENTE`: el siguiente intento comprueba las once cuentas antes de confirmar
el lote privado. No interpretar ese archivo pendiente como prueba de cuentas creadas.
Si hay cuentas parciales o contraseñas cambiadas, detenerse y revisar con el
encargado; no borrarlas ni resetearlas para forzar el script.

Ensayo reproducible, exclusivamente contra PostgreSQL local desechable:
`pnpm test:usuarios-demo`. Carga los fixtures sintéticos y las migraciones del
repositorio antes de comprobar creación, auditoría, repetición y login real.

## Reglas de cambios

Antes de añadir campos, estados, permisos, rutas o reportes, revisar
`DECISIONES_Y_DUDAS.md`. Si no existe una decisión, agregar una duda con el
formato normalizado y no inventar una regla de negocio. Las reglas específicas
de frontend se conservan en `docs/contexto/frontend/` y las del backend en
`docs/contexto/backend/AGENTS.md`.

## Documentación técnica centralizada

No se mantienen `README.md` dentro de módulos, frontend, base de datos o
colecciones. El `README.md` de la raíz presenta el repositorio y
`docs/README.md` indexa la documentación canónica. Arquitectura, persistencia,
contratos técnicos y operación se actualizan aquí; decisiones, estado técnico,
integración, pruebas y entregas se registran en sus documentos canónicos.

### Frontend React

El cliente vive en `frontend/`, usa React/Vite y se ejecuta desde la raíz con
`pnpm dev:web`, `pnpm typecheck:web`, `pnpm test:web` y `pnpm build:web`. En
desarrollo Vite sirve en `http://localhost:5173` y redirige `/api` a NestJS en
`http://localhost:3000`. `VITE_API_BASE_URL=/api/v1` es la configuración común.
`VITE_DEV_PROFESSIONAL_ID` y `VITE_DEV_CAPABILITIES` son ayudas exclusivamente
locales, públicas y no aptas para producción.

La organización es `src/app` para configuración global, `src/modules` para
funcionalidad institucional, `src/shared` para infraestructura reutilizable y
`src/styles` para estilos globales. Las páginas coordinan componentes y hooks;
las llamadas HTTP viven en `api/` del módulo. No guardar datos sensibles en
almacenamiento web, URL o logs. La interfaz usa capacidades para UX, pero la
autorización siempre corresponde al backend. Toda pantalla conserva estados de
carga, vacío, error, acceso denegado y conflicto.

### Módulos del backend

Cada módulo funcional agrupa controladores, servicios, DTO, entidades,
repositorios y presentadores propios según corresponda. Los controladores son el
inventario vigente de rutas. Un módulo consume interfaces públicas de otro; no
importa sus repositorios privados para omitir reglas de negocio. Legal, Trabajo
Social y Guardería se registran mediante `DomainModule` y `FormulariosModule`;
Evolución se registra directamente en `DomainModule`.

- Ficha Inicial crea beneficiaria, expediente y borrador en una transacción. Las
  ocho páginas visibles guardan 19 apartados; la página de familia crea o
  actualiza hijas e hijos estructurados.
- Formularios mantiene `formulario_area` y detalles tipados. Sus rutas
  compartidas permiten listar, crear, consultar, actualizar borradores,
  confirmar, descartar y consultar tipos. Los estados provienen de los códigos
  configurados; la API no inventa filas de catálogo.
- Legal administra fichas y referencias de beneficiarias, con paginación,
  versión, auditoría y adjuntos. Sus rutas propias están bajo `/api/v1/legal`.
- Trabajo Social publica resumen y fichas bajo `/api/v1/trabajo-social`; usa la
  interfaz pública de Evolución y el módulo Documentos.
- Guardería consulta hijas e hijos, fichas, responsables y padres biológicos o
  legales. Registrar un responsable autoriza recogida conforme a D-12; la
  paternidad no concede esa autorización por inferencia.
- Medicina lista fichas históricas de beneficiarias e hijos bajo
  `/api/v1/medicina`, con paginación y edad a la fecha de atención; no
  reclasifica históricos según la edad actual.
- Albergue coordina ingreso, movimientos, retorno, egreso, nacimiento e
  historial. Las escrituras atómicas y proyecciones pertenecen a repositorios;
  la vista vigente de estado derivado tiene consumidores y pruebas reales.
- Documentos es el único módulo operativo de PDF. Usa almacenamiento privado
  local mediante `DOCUMENTOS_DIR`, límite de 20 MiB y estados `VIGENTE` o
  `ANULADO`; nunca se sirve el directorio como contenido estático.
- Reportes administra las etiquetas canónicas de valores “Otro” y publica el
  consolidado administrativo mediante `GET /api/v1/reportes/administracion`.
  `anio` es obligatorio y `mes` opcional; la respuesta contiene los 17 bloques
  aprobados y el intervalo cerrado-abierto usado en `America/Guatemala`. El
  acceso está restringido a Administración General. La consulta no concede
  exportación ni impresión, que continúan pendientes en D-06.
- Administración, Auditoría, Expedientes y Psicología conservan sólo el alcance
  expresamente implementado. Una carpeta reservada no acredita rutas, permisos
  ni reglas futuras.

Las rutas exactas, DTO y respuestas se verifican en controladores, OpenAPI y
pruebas. Esta síntesis no autoriza ampliar reglas pendientes.

### Migraciones y esquema PostgreSQL

La API mantiene `synchronize` y `migrationsRun` desactivados. Los cambios del
esquema se incorporan como SQL incremental en `database/migrations/`; una
migración aplicada es inmutable. `database/migrations/manifest.json` es el
inventario canónico de nombres, equivalencias históricas, orden y SHA-256.
Su versión 2 registra además los componentes de la compactación autorizada en
D-72: las 92 migraciones históricas 028–119 se sustituyeron por siete archivos
028–034. Los componentes sólo equivalen al consolidado cuando el registro del
ambiente contiene el grupo completo; un grupo parcial se detiene para revisión.
`database/schema/001_esquema_base.sql` es una captura provisional para
instalaciones nuevas y no sustituye la revisión del ambiente ni acredita
producción.

Antes de coordinar una aplicación, ejecutar desde la raíz:

```sh
node scripts/verificar-migraciones.cjs
node scripts/verificar-migraciones.cjs --aplicadas registro-del-ambiente.json
```

El primer comando valida archivos, hashes y secuencia sin consultar PostgreSQL.
El segundo compara un registro `{"aplicadas":[{"archivo":"archivo.sql",
"sha256":"hash"}]}` aportado por el encargado. Un nombre histórico equivalente
no debe ejecutarse otra vez con el nombre nuevo.

La serie consolidada se aplica después de 027 y en orden 028–034. No debe
aplicarse sobre un ambiente que ya ejecutó sus componentes históricos 028–119;
en ese caso se aporta el registro histórico al verificador y se contrasta el
esquema, sin repetir SQL.

`scripts/migraciones-consolidadas.cjs` extrae temporalmente un componente
histórico sólo para los ensayos de conciliación que necesitan reconstruir un
estado intermedio. Esos temporales no son migraciones activas, no se registran
en el manifiesto y nunca se usan para desplegar un ambiente.

Para el ensayo local integral usar
`node --env-file=.env scripts/test-bd-consolidacion.cjs`. Crea y elimina una base
temporal propia; nunca debe apuntar a Neon. Antes de un ambiente compartido se
debe identificar ambiente, respaldo, ventana, objetos existentes y migración
faltante aprobada. Cada intento, resultado o reversión de Neon se registra en
`HISTORIAL_DOCUMENTAL.md` con responsable, momento de Guatemala, origen,
archivo/hash, evidencia previa, resultado y verificación posterior, sin secretos.

Las migraciones de conciliación se detienen cuando encuentran información
histórica incompatible; no deben forzarse ni resolverse borrando registros. Las
condiciones específicas están expresadas en el propio SQL, sus pruebas y
`PLANES_TECNICOS.md`. La migración 024 conserva documentos y versiones al
archivar la revisión documental; no usar una reversión que borre el archivo
histórico.

### Datos sintéticos y Postman

Los seeds de `database/seeds/` sólo se usan en instalaciones locales vacías.
`002_catalogos_iniciales.sql` carga catálogos aprobados sin crear cuentas ni
permisos; `003_paises_miembros_onu.sql` incorpora los 193 países aprobados. La
carga se prueba con `node --env-file=.env scripts/test-esquema-base.cjs` y nunca
se dirige a producción.

Las colecciones Postman usan datos sintéticos, una URL HTTP de loopback con
puerto explícito y prefijo `/api/v1`. No deben ejecutarse contra Neon compartido
o producción. `Legal.postman_collection.json`, `Social.postman_collection.json`,
`registros-area.postman_collection.json`, las colecciones documentales y las de
Persona 1/4 son contratos de prueba; sus variables, orden y precondiciones se
verifican dentro de cada colección y en los ejecutores de `scripts/` y `test/`.
Los resultados comprobados se registran en `VERIFICACION_CALIDAD.md`, no junto a
las colecciones.

### Seguridad implementada

El módulo de Seguridad conserva el contrato local Bearer/JWT HS256 de 15
minutos, Argon2id, sesiones revocables en PostgreSQL, cambio obligatorio de
contraseña y administración auditada de cuentas. `SeguridadService` orquesta;
los repositorios de usuarios, sesiones y autorización encapsulan persistencia.
Los guards verifican firma, forma del payload, sesión vigente, cuenta activa,
rol actual, permisos y ámbito declarado. Importar el módulo no protege
automáticamente todos los controladores.

Las rutas vigentes son `POST /seguridad/login`, `GET /seguridad/perfil`,
`POST /seguridad/logout`, `PATCH /seguridad/cambiar-contrasena`,
`POST /seguridad/usuarios` y las operaciones administrativas de activación o
desactivación. Los identificadores de base se transportan como strings. Login
devuelve `access_token`, `token_type: Bearer`, `expires_in: 900` y el usuario;
perfil devuelve una identidad plana. El cliente debe normalizar ambos contratos,
validar la sesión mediante perfil y eliminar su credencial al cerrar sesión.

`JwtAuthGuard` no es global. Un permiso de rol no sustituye la pertenencia al
expediente o registro. No registrar tokens, hashes o contraseñas. Las decisiones
productivas de proveedor, cookies `HttpOnly`, CSRF, renovación, MFA,
recuperación, bloqueo, dispositivos, matriz definitiva, secretos y despliegue
continúan en D-02 y su traspaso está en `PLANES_TECNICOS.md`.

Las pruebas de aceptación deben cubrir login válido e inválido, perfil, expiry,
logout y reutilización, cambio obligatorio, creación y estado de cuentas,
permisos, revocación y auditoría sin secretos. La evidencia se registra en
`VERIFICACION_CALIDAD.md`.
