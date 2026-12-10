# Beneficiarias

Identidad maestra, consulta paginada, coincidencias, perfil, actualización y
estado del expediente. Los controladores delegan al servicio y la persistencia
vive en repositorios.

Los documentos se almacenan en `documento_identificacion_beneficiaria`, con un
solo DPI/CUI por beneficiaria conforme a D-17 y migración 047. Los campos `cui`
y `paisCuiId` de la entidad son proyecciones de compatibilidad, no columnas del
perfil. Las categorías residenciales se vinculan a `residencia_id` y conservan
su historial al desactivarse. La geografía se resuelve mediante la función
institucional de jerarquía.

El ensayo `test/admision-consolidada.integration.cjs` instala el esquema y las
migraciones en PostgreSQL desechable; requiere compilar la API y disponer de
Docker. No usa la conexión configurada del proyecto. La integración de
autorización definitiva se coordina con Seguridad y no queda acreditada por las
pruebas de repositorios.
