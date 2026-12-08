-- D-22 (2026-12-08): texto de seguimiento propio de la Ficha Inicial.
-- Amplía únicamente la lista de narrativas; no crea entradas evolutivas.
BEGIN;
CREATE OR REPLACE FUNCTION new_horizons.seccion_contiene_solo_narrativa(seccion text, contenido jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT jsonb_typeof(contenido)='object' AND contenido - CASE seccion
    WHEN 'identificacion' THEN ARRAY['observacionesIdentificacion']
    WHEN 'motivo-consulta' THEN ARRAY['relato']
    WHEN 'analisis-riesgo' THEN ARRAY['analisis']
    WHEN 'plan-seguridad' THEN ARRAY['plan']
    WHEN 'entrevista-inicial' THEN ARRAY['detalle']
    WHEN 'seguimiento' THEN ARRAY['detalle']
    WHEN 'observaciones' THEN ARRAY['detalle']
    ELSE ARRAY[]::text[]
  END = '{}'::jsonb
$$;
COMMIT;
