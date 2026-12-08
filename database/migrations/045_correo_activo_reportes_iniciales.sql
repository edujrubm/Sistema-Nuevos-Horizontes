-- Alinea la unicidad del correo y las fuentes de admisión con las decisiones
-- aprobadas; no altera cuentas, fichas ni migraciones históricas.
BEGIN;

LOCK TABLE new_horizons.usuario IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM new_horizons.usuario
    WHERE activo AND correo_electronico IS NOT NULL
    GROUP BY lower(correo_electronico) HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Existen cuentas activas con el mismo correo; se requiere conciliación';
  END IF;
END $$;

DROP INDEX new_horizons.uq_usuario_correo_electronico;
CREATE UNIQUE INDEX uq_usuario_correo_electronico
  ON new_horizons.usuario (lower(correo_electronico))
  WHERE correo_electronico IS NOT NULL AND activo;

-- La función tipada conserva sus permisos y su tratamiento geográfico.
CREATE OR REPLACE FUNCTION new_horizons.reporteria_mujeres_periodo(inicio date, fin_exclusivo date)
RETURNS TABLE (
  beneficiaria_id bigint, ficha_atencion_id bigint, creado_en timestamptz,
  edad_cierre integer, estado_civil_id bigint, nivel_estudio_id bigint,
  alfabetismo boolean, ocupacion_id bigint, etnia_id bigint, nacionalidad_pais_id bigint,
  pais_origen_id bigint, departamento_origen_id bigint, municipio_origen_id bigint,
  pais_residencia_id bigint, departamento_residencia_id bigint, municipio_residencia_id bigint,
  tiene_fotografia boolean
)
LANGUAGE sql STABLE SECURITY INVOKER AS $$
  SELECT * FROM new_horizons.reporteria_mujeres_por_tipo_periodo(inicio,fin_exclusivo,'INICIAL')
$$;

CREATE OR REPLACE FUNCTION new_horizons.reporteria_primera_atencion_periodo(inicio date, fin_exclusivo date)
RETURNS TABLE(expediente_id bigint, beneficiaria_id bigint, ficha_atencion_id bigint, creado_en timestamptz)
LANGUAGE plpgsql STABLE SECURITY INVOKER AS $$
BEGIN
  IF inicio IS NULL OR fin_exclusivo IS NULL OR inicio >= fin_exclusivo THEN
    RAISE EXCEPTION 'El período requiere fechas válidas con inicio anterior al fin';
  END IF;
  RETURN QUERY
  SELECT f.expediente_id,e.beneficiaria_id,f.id_ficha_atencion,f.creado_en
  FROM new_horizons.ficha_atencion f
  JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
  WHERE f.estado='CONFIRMADA' AND f.tipo='INICIAL'
    AND f.creado_en >= (inicio::timestamp AT TIME ZONE 'America/Guatemala')
    AND f.creado_en < (fin_exclusivo::timestamp AT TIME ZONE 'America/Guatemala');
END $$;

COMMIT;
