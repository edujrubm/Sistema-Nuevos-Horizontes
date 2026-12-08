# Medicina

Consultas paginadas de fichas médicas de beneficiarias, niñas y niños.

## Rutas

Todas las rutas usan el prefijo global `/api/v1`:

- `GET /medicina/beneficiarias/:id/fichas`
- `GET /medicina/hijos/:id/fichas`

Ambas admiten `limit` (1 a 100, predeterminado 20) y `cursor` como parámetros opcionales.
La respuesta incluye cabecera, identidad histórica, edad calculada a la fecha de atención
y detalle clínico. Estos datos se obtienen de `v_identidad_formulario` y `consulta_medica`.

La ruta de beneficiarias devuelve las fichas históricas `MEDICINA_ADOLESCENTE` y
`MEDICINA_MUJER` según el tipo registrado en cada atención. La ruta de hijos devuelve
exclusivamente `MEDICINA_NINEZ`. La consulta no reclasifica una ficha histórica usando la edad
actual y cada variante expone únicamente sus campos aplicables.

Las rutas exigen sesión. Su exposición institucional requiere autorización efectiva por
expediente y área conforme a D-17.
