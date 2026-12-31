# Traspaso de QA — Sistema Nuevos Horizontes

La rama de entrega es `qa/pruebas-reportes-20261216`. Integra `origin/main` hasta `0d1b997` (PR 72). Este traspaso reúne los cambios locales, las decisiones confirmadas y las pruebas que aún se deben completar. Los informes de ambas rondas conservan los pasos, mensajes e identificadores de solicitud disponibles.

- [Primera ronda de QA](INFORME_QA_GRUPO_4.md)
- [Segunda ronda de QA y sus 33 hallazgos](INFORME_QA_GRUPO_4_RONDA_2.md)

## Cambios implementados

| Módulo | Cambio |
| --- | --- |
| Ficha Inicial | El selector de país emisor queda fijo en Guatemala para DPI/CUI. Pasaporte permite elegir país. En residencia extranjera, departamento y municipio se deshabilitan y la actualización geográfica descarta las subdivisiones anteriores al registrar el nuevo país. |
| Familia | El DPI/CUI de hijas e hijos admite 13 dígitos y conserva los ceros iniciales. Se permite reabrir registros antiguos con un valor previo fuera del formato. El servidor valida la edad de la persona agresora de 0 a 100 y el formato del ingreso mensual, devolviendo errores de campo. |
| Catálogos | Se alinearon los valores «Violación sexual» y «Otra relación» con PostgreSQL. La 066 agrega Trata, Misoginia y Femicidio al catálogo de tipos de violencia. |
| Presentación | Se ajustaron las casillas de la Ficha Inicial, la marca de obligatoriedad de medios de agresión y la pregunta «¿Quién realizó la entrevista?». La cuenta sigue siendo la firma de la ficha. |
| Legal | La fecha de atención se inicia con la fecha y hora de Guatemala en un borrador nuevo y queda editable. Se marcaron los campos de detalle exigidos para confirmar. |
| Trabajo Social | Se marcan los campos de detalle obligatorios y se valida la página antes de avanzar. Coordinación con otras áreas usa un selector que envía el identificador del catálogo. |
| Coordinaciones | Legal y Trabajo Social reconocen la capacidad de gestión de fichas con ámbito de su propia área. El servidor conserva las comprobaciones de permiso y asignación vigente. El main integrado incluye mejoras para alcance por área, navegación de Albergue y recuperación de sesión. |
| Reportes | Dirección puede ver tablero y consolidado agregados. Los listados nominales Anual y MINGOB y sus operaciones de consulta, exportación e impresión están bloqueados para Dirección. Administración conserva el flujo nominal con los permisos correspondientes. |

## Base de datos

- `064_lectura_albergue_trabajador.sql` y `065_consulta_movimientos_albergue.sql` vienen de main.
- `066_catalogo_tipos_violencia.sql` contiene el cambio local. La migración se renumeró durante la integración para conservar ambas migraciones de Albergue.
- Los archivos están en [database/migrations](../database/migrations/README.md), con los hashes en [manifest.json](../database/migrations/manifest.json). Revisar el historial aplicado de cada ambiente antes de ejecutar scripts. La API no ejecuta las migraciones al arrancar.
- La instalación limpia hasta la 066 y su reaplicación sin duplicados se comprobaron en PostgreSQL 18 local aislado. La base compartida de QA no se cambió en esta entrega.

## Retomar desde otra cuenta

La otra cuenta necesita acceso al repositorio y las credenciales de aplicación y base QA por el canal autorizado del equipo.

```powershell
git clone https://github.com/edujrubm/Sistema-Nuevos-Horizontes.git
cd Sistema-Nuevos-Horizontes
git switch --track origin/qa/pruebas-reportes-20261216
pnpm install --frozen-lockfile
```

Configurar el archivo local `.env` según [README](../README.md). Ejecutar `pnpm start:dev` y `pnpm dev:web` en terminales separadas. Abrir `http://localhost:5173`. Para validar el repositorio, ejecutar `pnpm run check`.

## Verificación de la entrega

- Inventario de migraciones y cinco pruebas de inventario aprobadas.
- 242 pruebas de backend aprobadas, ocho omitidas. Se comprobó que Dirección recibe rechazo al solicitar listados nominales, exportación e impresión.
- Tras ajustar el hook de permisos por área, pasaron 100 pruebas dirigidas de frontend y se omitieron dos. Incluyen Legal, Trabajo Social, Reportes y navegación/autenticación. Compilaron API y frontend.
- La primera ejecución completa tras integrar main detectó fallos en las pruebas de Legal por usar un hook que exigía un proveedor de autenticación. Se corrigió el hook y se reejecutaron las suites afectadas. Falta volver a correr toda la suite de frontend sobre el estado final.

## Pendientes y orden de continuación

1. Verificar en QA las migraciones pendientes y probar con expedientes ficticios autorizados. Para cada coordinación, comprobar las fichas visibles y que pueda crear en su área con asignación vigente. Incluir casos fuera de alcance y comprobar que se denieguen.
2. Probar Dirección frente a Administración tanto en pantalla como en los endpoints de listado, exportación e impresión. Verificar que los reportes agregados siguen disponibles con sus filtros.
3. Repetir el flujo de alta y reapertura de fichas de Medicina, Psicología, Legal y Trabajo Social. Revisar los 403 de Hoja evolutiva, el 404 de narrativas y los fallos de creación según sus identificadores de solicitud.
4. Completar las verificaciones de Guardería y de fichas infantiles, incluido el registro de hijas e hijos desde expedientes autorizados. Sigue abierto el flujo de fecha de nacimiento desconocida con edad aproximada y actualización posterior.
5. Resolver los demás cambios del informe según su prioridad, incluidos Estado civil «Otro», la definición institucional de país de origen, el diseño de selección múltiple y la confirmación de guardado al navegar por Legal.
6. Los tableros de reportería por coordinación quedaron pendientes por decisión del usuario. Definir indicadores y alcance cuando se retome ese punto.
