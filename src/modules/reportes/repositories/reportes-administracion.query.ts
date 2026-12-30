/**
 * Proyección consolidada de los 17 bloques aprobados. Las funciones de período
 * aplican los cortes institucionales en America/Guatemala y excluyen borradores.
 */
export const CONSULTAR_REPORTE_ADMINISTRACION_SQL = `
WITH mujeres AS MATERIALIZED (
  SELECT * FROM new_horizons.reporteria_mujeres_periodo($1::date,$2::date)
), demografia AS MATERIALIZED (
  SELECT * FROM mujeres WHERE tiene_fotografia
), hijos AS MATERIALIZED (
  SELECT DISTINCT nino_id,genero FROM new_horizons.reporteria_hijos_periodo($1::date,$2::date)
), gestacion AS MATERIALIZED (
  SELECT * FROM new_horizons.reporteria_gestacion_periodo($1::date,$2::date)
), ocupaciones AS MATERIALIZED (
  SELECT * FROM new_horizons.reporteria_ocupacion_periodo($1::date,$2::date)
), acciones_iniciales AS (
  SELECT accion.codigo,count(*)::integer cantidad
  FROM mujeres m
  JOIN new_horizons.ficha_atencion f ON f.id_ficha_atencion=m.ficha_atencion_id
  CROSS JOIN LATERAL (SELECT DISTINCT codigo FROM unnest(f.acciones_iniciales) AS a(codigo)) accion
  GROUP BY accion.codigo
), acciones_resumen AS (
  SELECT t.codigo,t.nombre,t.orden,coalesce(a.cantidad,0) cantidad
  FROM new_horizons.tipo_accion_evolutiva t
  LEFT JOIN acciones_iniciales a USING (codigo)
  UNION ALL
  SELECT 'OTRA','Otra',32767,coalesce((SELECT cantidad FROM acciones_iniciales WHERE codigo='OTRA'),0)
), rangos_edad(orden,codigo,nombre,edad_minima,edad_maxima) AS (VALUES
  (1,'0_5','0 a 5',0,5),(2,'6_10','6 a 10',6,10),
  (3,'11_15','11 a 15',11,15),(4,'16_20','16 a 20',16,20),
  (5,'21_25','21 a 25',21,25),(6,'26_30','26 a 30',26,30),
  (7,'31_35','31 a 35',31,35),(8,'36_40','36 a 40',36,40),
  (9,'41_45','41 a 45',41,45),(10,'46_50','46 a 50',46,50),
  (11,'51_55','51 a 55',51,55),(12,'56_60','56 a 60',56,60),
  (13,'61_MAS','61 o más',61,NULL)
), edades AS (
  SELECT r.orden,r.codigo,r.nombre,count(d.beneficiaria_id)::integer cantidad
  FROM rangos_edad r LEFT JOIN demografia d
    ON d.edad_cierre>=r.edad_minima
   AND (r.edad_maxima IS NULL OR d.edad_cierre<=r.edad_maxima)
  GROUP BY r.orden,r.codigo,r.nombre
), estados_civiles AS (
  SELECT e.estado_civil_id::text codigo,e.nombre,
         count(d.beneficiaria_id)::integer cantidad
  FROM new_horizons.estado_civil e
  LEFT JOIN demografia d ON d.estado_civil_id=e.estado_civil_id
  GROUP BY e.estado_civil_id,e.nombre
), niveles AS (
  SELECT n.nivel_estudio_id::text codigo,n.nombre,
         count(d.beneficiaria_id)::integer cantidad
  FROM new_horizons.nivel_estudio n
  LEFT JOIN demografia d ON d.nivel_estudio_id=n.nivel_estudio_id
  GROUP BY n.nivel_estudio_id,n.nombre
), ocupaciones_clasificadas AS (
  SELECT coalesce(nombre_canonico,nombre_original,'Sin dato') nombre,
         requiere_revision,
         CASE
           WHEN coalesce(nombre_canonico,nombre_original) IN (
             'Estudiante','Maestra','Perita Contadora','Médica',
             'Administradora de Empresas','Secretaria Oficinista','Enfermera',
             'Licenciada','Licenciada en trabajo social','Ingeniera agrónoma',
             'Asesora de ventas','Psicóloga','Profesional en Maestría',
             'Profesional con maestría','Procuradora jurídica'
           ) THEN 'PROFESIONAL'
           WHEN coalesce(nombre_canonico,nombre_original) IS NULL
             OR coalesce(nombre_canonico,nombre_original)='Otra'
             THEN 'SIN_CLASIFICAR'
           ELSE 'NO_PROFESIONAL'
         END grupo
  FROM ocupaciones
  WHERE ocupacion_original_id IS NOT NULL
), ocupaciones_resumen AS (
  SELECT nombre,grupo,bool_or(requiere_revision) requiere_revision,
         count(*)::integer cantidad
  FROM ocupaciones_clasificadas
  GROUP BY nombre,grupo
), nacionalidades AS (
  SELECT coalesce(p.pais_id::text,'SIN_DATO') codigo,coalesce(p.nombre,'Sin dato') nombre,count(*)::integer cantidad
  FROM mujeres d LEFT JOIN new_horizons.pais p ON p.pais_id=d.nacionalidad_pais_id
  GROUP BY p.pais_id,p.nombre
), procedencias AS (
  SELECT CASE
           WHEN p.pais_id IS NULL THEN 'SIN_DATO'
           WHEN lower(p.nombre)<>'guatemala' THEN 'PAIS'
           WHEN lower(dep.nombre)='quetzaltenango' AND mun.nombre IS NOT NULL
             THEN 'MUNICIPIO_QUETZALTENANGO'
           WHEN dep.nombre IS NOT NULL THEN 'DEPARTAMENTO'
           ELSE 'PAIS'
         END grupo,
         CASE
           WHEN p.pais_id IS NULL THEN 'Sin dato'
           WHEN lower(p.nombre)<>'guatemala' THEN p.nombre
           WHEN lower(dep.nombre)='quetzaltenango' AND mun.nombre IS NOT NULL
             THEN mun.nombre
           WHEN dep.nombre IS NOT NULL THEN dep.nombre
           ELSE p.nombre
         END nombre,
         count(*)::integer cantidad
  FROM mujeres d
  LEFT JOIN new_horizons.pais p ON p.pais_id=d.pais_origen_id
  LEFT JOIN new_horizons.departamento dep
    ON dep.departamento_id=d.departamento_origen_id
  LEFT JOIN new_horizons.municipio mun ON mun.municipio_id=d.municipio_origen_id
  GROUP BY 1,2
), areas_residencia AS (
  SELECT t.codigo,t.nombre,count(c.id)::integer cantidad
  FROM new_horizons.tipo_categoria_residencial t
  LEFT JOIN new_horizons.foto_categoria_residencial c
    ON c.categoria_codigo=t.codigo AND c.activo
   AND EXISTS (
     SELECT 1 FROM mujeres m
     JOIN new_horizons.ficha_atencion_foto_demografica f
       ON f.ficha_atencion_id=m.ficha_atencion_id
     WHERE f.id=c.foto_demografica_id
   )
  GROUP BY t.codigo,t.nombre
), origenes_referencia AS (
  SELECT o.codigo,o.nombre,o.categoria,o.orden,
         count(m.beneficiaria_id)::integer cantidad
  FROM new_horizons.origen_referencia o
  LEFT JOIN new_horizons.ficha_atencion f ON o.origen_referencia_id=ANY(COALESCE(f.origenes_referencia_ids, ARRAY[f.origen_referencia_id]))
  LEFT JOIN mujeres m ON m.ficha_atencion_id=f.id_ficha_atencion
  GROUP BY o.codigo,o.nombre,o.categoria,o.orden
), relaciones_agresor AS (
  SELECT r.codigo,r.nombre,r.orden,
         CASE
           WHEN r.codigo IN ('ESPOSO','EX_ESPOSO','COMPANERO','EX_COMPANERO',
             'NOVIO','EX_NOVIO','EX_CONVIVIENTE','CONCUNO','CONVIVIENTE','SUEGRO')
             THEN 'PAREJA_Y_AFINES'
           WHEN r.codigo IN ('VECINO','JEFE','AMIGO','CONOCIDO','DESCONOCIDO','MAESTRO')
             THEN 'ENTORNO'
           ELSE 'FAMILIA_Y_OTROS'
         END grupo,
         count(a.id_agresor)::integer cantidad
  FROM new_horizons.relacion_agresor r
  LEFT JOIN new_horizons.agresores_ficha_atencion a
    ON a.relacion_agresor_id=r.relacion_agresor_id AND a.activo
   AND EXISTS (SELECT 1 FROM mujeres m WHERE m.ficha_atencion_id=a.ficha_atencion_id)
  GROUP BY r.codigo,r.nombre,r.orden
), violencias AS (
  SELECT v.tipo_violencia_id::text codigo,v.tipo nombre,
         count(fv.ficha_atencion_id)::integer cantidad
  FROM new_horizons.tipo_violencia v
  LEFT JOIN new_horizons.ficha_atencion_tipo_violencia fv
    ON fv.tipo_violencia_id=v.tipo_violencia_id AND fv.activo
   AND EXISTS (SELECT 1 FROM mujeres m WHERE m.ficha_atencion_id=fv.ficha_atencion_id)
  GROUP BY v.tipo_violencia_id,v.tipo
), motivos AS (
  SELECT c.codigo,c.nombre,c.orden,count(fm.id)::integer cantidad
  FROM new_horizons.motivo_consulta c
  LEFT JOIN new_horizons.ficha_atencion_motivo_consulta fm
    ON fm.motivo_consulta_id=c.motivo_consulta_id AND fm.activo
   AND EXISTS (SELECT 1 FROM mujeres m WHERE m.ficha_atencion_id=fm.ficha_atencion_id)
  GROUP BY c.codigo,c.nombre,c.orden
), referencias_externas AS (
  SELECT e.referencia_externa_id::text codigo,e.tipo nombre,
         count(r.id)::integer cantidad
  FROM new_horizons.referencia_externa e
  LEFT JOIN new_horizons.ficha_referencia_recomendada r
    ON r.referencia_externa_id=e.referencia_externa_id AND r.activo
   AND EXISTS (SELECT 1 FROM mujeres m WHERE m.ficha_atencion_id=r.ficha_atencion_id)
  GROUP BY e.referencia_externa_id,e.tipo
  UNION ALL
  SELECT 'NINGUNA','Ninguna',count(*)::integer
  FROM mujeres m JOIN new_horizons.ficha_atencion f
    ON f.id_ficha_atencion=m.ficha_atencion_id
  WHERE f.sin_referencia_externa IS TRUE
), referencias_internas AS (
  SELECT i.referencia_interna_id::text codigo,i.tipo nombre,
         count(r.id)::integer cantidad
  FROM new_horizons.referencia_interna i
  LEFT JOIN new_horizons.ficha_referencia_recomendada r
    ON r.referencia_interna_id=i.referencia_interna_id AND r.activo
   AND EXISTS (SELECT 1 FROM mujeres m WHERE m.ficha_atencion_id=r.ficha_atencion_id)
  GROUP BY i.referencia_interna_id,i.tipo
)
SELECT jsonb_build_object(
  'mujeresAtendidas',jsonb_build_object('total',(SELECT count(*)::integer FROM mujeres)),
  'mujeresPrimeraAtencion',jsonb_build_object('total',(
    SELECT count(*)::integer
    FROM new_horizons.reporteria_primera_atencion_periodo($1::date,$2::date)
  )),
  'edades',jsonb_build_object(
    'filas',(SELECT jsonb_agg(jsonb_build_object('codigo',codigo,'nombre',nombre,'cantidad',cantidad) ORDER BY orden) FROM edades),
    'total',(SELECT count(*)::integer FROM mujeres),
    'sinDato',(SELECT count(*)::integer FROM mujeres WHERE edad_cierre IS NULL)
  ),
  'hijasHijosGestacion',jsonb_build_object(
    'mujeres',(SELECT count(*)::integer FROM hijos WHERE genero='F'),
    'hombres',(SELECT count(*)::integer FROM hijos WHERE genero='M'),
    'sinClasificar',(SELECT count(*)::integer FROM hijos WHERE genero IS NULL OR genero NOT IN ('F','M')),
    'gestacion',(SELECT count(DISTINCT beneficiaria_id)::integer FROM gestacion WHERE en_gestacion IS TRUE),
    'gestacionSinDato',(SELECT count(*)::integer FROM gestacion WHERE en_gestacion IS NULL)
  ),
  'estadoCivil',jsonb_build_object(
    'filas',(SELECT jsonb_agg(jsonb_build_object('codigo',codigo,'nombre',nombre,'cantidad',cantidad) ORDER BY nombre) FROM estados_civiles),
    'total',(SELECT count(*)::integer FROM mujeres),
    'sinDato',(SELECT count(*)::integer FROM mujeres WHERE estado_civil_id IS NULL)
  ),
  'escolaridad',jsonb_build_object(
    'sabeLeerEscribir',(SELECT count(*)::integer FROM demografia WHERE alfabetismo IS TRUE),
    'noSabeLeerEscribir',(SELECT count(*)::integer FROM mujeres WHERE alfabetismo IS FALSE),
    'alfabetismoSinDato',(SELECT count(*)::integer FROM mujeres WHERE alfabetismo IS NULL),
    'filas',(SELECT jsonb_agg(jsonb_build_object('codigo',codigo,'nombre',nombre,'cantidad',cantidad) ORDER BY nombre) FROM niveles),
    'total',(SELECT count(*)::integer FROM mujeres),
    'sinDato',(SELECT count(*)::integer FROM mujeres WHERE nivel_estudio_id IS NULL)
  ),
  'ocupaciones',jsonb_build_object(
    'filas',(SELECT coalesce(jsonb_agg(jsonb_build_object('grupo',grupo,'nombre',nombre,'cantidad',cantidad,'requiereRevision',requiere_revision) ORDER BY grupo,nombre),'[]'::jsonb) FROM ocupaciones_resumen),
    'subtotales',(SELECT coalesce(jsonb_agg(jsonb_build_object('grupo',grupo,'cantidad',cantidad) ORDER BY grupo),'[]'::jsonb) FROM (SELECT grupo,sum(cantidad)::integer cantidad FROM ocupaciones_resumen GROUP BY grupo) s),
    'total',(SELECT count(*)::integer FROM mujeres),
    'sinDato',(SELECT count(*)::integer FROM mujeres WHERE ocupacion_id IS NULL)
  ),
  'etnias',jsonb_build_object(
    'filas',jsonb_build_array(
      jsonb_build_object('codigo','MAYA','nombre','Maya','cantidad',(SELECT count(*)::integer FROM demografia d JOIN new_horizons.etnia e ON e.etnia_id=d.etnia_id WHERE lower(e.nombre)='maya')),
      jsonb_build_object('codigo','MESTIZA','nombre','Mestiza','cantidad',(SELECT count(*)::integer FROM demografia d JOIN new_horizons.etnia e ON e.etnia_id=d.etnia_id WHERE lower(e.nombre)='mestiza')),
      jsonb_build_object('codigo','OTRO','nombre','Otro','cantidad',(SELECT count(*)::integer FROM demografia d JOIN new_horizons.etnia e ON e.etnia_id=d.etnia_id WHERE lower(e.nombre) NOT IN ('maya','mestiza')))
    ),
    'total',(SELECT count(*)::integer FROM mujeres),
    'sinDato',(SELECT count(*)::integer FROM mujeres WHERE etnia_id IS NULL)
  ),
  'nacionalidades',(SELECT coalesce(jsonb_agg(jsonb_build_object('codigo',codigo,'nombre',nombre,'cantidad',cantidad) ORDER BY nombre),'[]'::jsonb) FROM nacionalidades),
  'procedencias',(SELECT coalesce(jsonb_agg(jsonb_build_object('grupo',grupo,'nombre',nombre,'cantidad',cantidad) ORDER BY CASE grupo WHEN 'MUNICIPIO_QUETZALTENANGO' THEN 1 WHEN 'DEPARTAMENTO' THEN 2 ELSE 3 END,nombre),'[]'::jsonb) FROM procedencias),
  'areasResidencia',jsonb_build_object('filas',(SELECT jsonb_agg(jsonb_build_object('codigo',codigo,'nombre',nombre,'cantidad',cantidad) ORDER BY nombre) FROM areas_residencia),'total',(SELECT count(*)::integer FROM mujeres)),
  'origenReferencia',jsonb_build_object(
    'filas',(SELECT jsonb_agg(jsonb_build_object('codigo',codigo,'nombre',nombre,'categoria',categoria,'cantidad',cantidad) ORDER BY orden) FROM origenes_referencia),
    'subtotales',(SELECT jsonb_agg(jsonb_build_object('categoria',categoria,'cantidad',cantidad) ORDER BY categoria) FROM (SELECT categoria,sum(cantidad)::integer cantidad FROM origenes_referencia GROUP BY categoria) s),
    'total',(SELECT sum(cantidad)::integer FROM origenes_referencia)
  ),
  'personasAgresoras',jsonb_build_object(
    'filas',(SELECT jsonb_agg(jsonb_build_object('codigo',codigo,'nombre',nombre,'grupo',grupo,'cantidad',cantidad) ORDER BY orden) FROM relaciones_agresor),
    'subtotales',(SELECT jsonb_agg(jsonb_build_object('grupo',grupo,'cantidad',cantidad) ORDER BY grupo) FROM (SELECT grupo,sum(cantidad)::integer cantidad FROM relaciones_agresor GROUP BY grupo) s),
    'total',(SELECT sum(cantidad)::integer FROM relaciones_agresor)
  ),
  'tiposViolencia',jsonb_build_object('filas',(SELECT jsonb_agg(jsonb_build_object('codigo',codigo,'nombre',nombre,'cantidad',cantidad) ORDER BY nombre) FROM violencias),'total',(SELECT sum(cantidad)::integer FROM violencias)),
  'motivosVisita',jsonb_build_object('filas',(SELECT jsonb_agg(jsonb_build_object('codigo',codigo,'nombre',nombre,'cantidad',cantidad) ORDER BY orden) FROM motivos),'total',(SELECT sum(cantidad)::integer FROM motivos)),
  'referenciasExternas',jsonb_build_object('filas',(SELECT jsonb_agg(jsonb_build_object('codigo',codigo,'nombre',nombre,'cantidad',cantidad) ORDER BY nombre) FROM referencias_externas),'total',(SELECT sum(cantidad)::integer FROM referencias_externas)),
  'referenciasInternas',jsonb_build_object('filas',(SELECT jsonb_agg(jsonb_build_object('codigo',codigo,'nombre',nombre,'cantidad',cantidad) ORDER BY nombre) FROM referencias_internas),'total',(SELECT sum(cantidad)::integer FROM referencias_internas)),
  'accionesPrimeraAtencion',jsonb_build_object('filas',(SELECT jsonb_agg(jsonb_build_object('codigo',codigo,'nombre',nombre,'cantidad',cantidad) ORDER BY orden) FROM acciones_resumen),'total',(SELECT sum(cantidad)::integer FROM acciones_resumen))
) AS data`;

