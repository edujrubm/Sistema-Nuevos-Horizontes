-- Matriz institucional de roles, asignaciones vigentes y trazabilidad de acceso.
-- D-02, resoluciones del 2026-12-06.
BEGIN;

ALTER TABLE new_horizons.permisos
  ALTER COLUMN tipo_permisos TYPE varchar(40);
ALTER TABLE new_horizons.recursos
  ALTER COLUMN tipo_recursos TYPE varchar(60);
ALTER TABLE new_horizons.rol
  ALTER COLUMN descripcion TYPE varchar(200);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM new_horizons.permisos
    WHERE tipo_permisos IS NOT NULL
    GROUP BY tipo_permisos HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'El catálogo de permisos contiene códigos duplicados';
  END IF;
  IF EXISTS (
    SELECT 1 FROM new_horizons.recursos
    WHERE tipo_recursos IS NOT NULL
    GROUP BY tipo_recursos HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'El catálogo de recursos contiene códigos duplicados';
  END IF;
  IF EXISTS (
    SELECT 1 FROM new_horizons.rol
    WHERE tipo_rol IS NOT NULL
    GROUP BY tipo_rol,coalesce(id_area,0) HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'El catálogo de roles contiene códigos y ámbitos duplicados';
  END IF;
END $$;

CREATE UNIQUE INDEX uq_permiso_codigo
  ON new_horizons.permisos(tipo_permisos)
  WHERE tipo_permisos IS NOT NULL;
CREATE UNIQUE INDEX uq_recurso_codigo
  ON new_horizons.recursos(tipo_recursos)
  WHERE tipo_recursos IS NOT NULL;
CREATE UNIQUE INDEX uq_rol_codigo_ambito
  ON new_horizons.rol(tipo_rol,coalesce(id_area,0))
  WHERE tipo_rol IS NOT NULL;

INSERT INTO new_horizons.permisos(tipo_permisos)
SELECT codigo FROM (VALUES
  ('consultar'),('imprimir'),('descargar'),('exportar'),('crear'),
  ('editar_borrador'),('confirmar'),('solicitar_correccion'),
  ('corregir_autorizado'),('aprobar_correccion'),('revocar_correccion'),
  ('anular'),('restituir'),('administrar'),('asignar'),('inhabilitar'),
  ('habilitar'),('restablecer')
) AS catalogo(codigo)
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.permisos p WHERE p.tipo_permisos=catalogo.codigo
);

INSERT INTO new_horizons.recursos(tipo_recursos,link)
SELECT codigo,NULL FROM (VALUES
  ('perfil_compartido'),('expediente'),('ficha_inicial'),
  ('narrativa_ficha_inicial'),('ficha_area'),('evolucion_area'),
  ('documento_area'),('reporte_institucional'),('reporte_area'),
  ('usuarios'),('roles_asignaciones'),('categorias'),('auditoria'),
  ('derivacion_area'),('albergue_estancia'),('guarderia_ficha'),
  ('guarderia_responsable'),('informacion_infantil')
) AS catalogo(codigo)
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.recursos r WHERE r.tipo_recursos=catalogo.codigo
);

INSERT INTO new_horizons.rol(tipo_rol,descripcion,id_area)
SELECT codigo,descripcion,NULL FROM (VALUES
  ('directora_general','Dirección General de solo lectura institucional'),
  ('administrador_general','Administración de seguridad y operación'),
  ('coordinador_area','Coordinación con ámbito de área'),
  ('personal_medico','Atención profesional médica'),
  ('psicologia','Atención profesional psicológica'),
  ('personal_legal','Atención profesional legal'),
  ('trabajo_social','Atención profesional de Trabajo Social'),
  ('coordinacion_albergue','Coordinación de Albergue Temporal'),
  ('trabajador_albergue','Operación de Albergue Temporal'),
  ('coordinacion_guarderia','Coordinación de Guardería'),
  ('secretaria','Captura institucional de Ficha Inicial'),
  ('trabajadora_guarderia','Consulta operativa limitada de Guardería'),
  ('digitalizador_ficha_inicial','Migración temporal de Ficha Inicial'),
  ('digitalizador_area','Migración temporal de registros de área')
) AS catalogo(codigo,descripcion)
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.rol r
  WHERE r.tipo_rol=catalogo.codigo AND r.id_area IS NULL
);

WITH matriz(rol,permiso,recurso) AS (VALUES
  ('directora_general','consultar','perfil_compartido'),
  ('directora_general','consultar','expediente'),
  ('directora_general','imprimir','expediente'),
  ('directora_general','consultar','ficha_inicial'),
  ('directora_general','consultar','narrativa_ficha_inicial'),
  ('directora_general','consultar','ficha_area'),
  ('directora_general','consultar','evolucion_area'),
  ('directora_general','consultar','documento_area'),
  ('directora_general','consultar','reporte_institucional'),
  ('directora_general','exportar','reporte_institucional'),

  ('administrador_general','crear','usuarios'),
  ('administrador_general','habilitar','usuarios'),
  ('administrador_general','inhabilitar','usuarios'),
  ('administrador_general','restablecer','usuarios'),
  ('administrador_general','administrar','usuarios'),
  ('administrador_general','administrar','roles_asignaciones'),
  ('administrador_general','asignar','roles_asignaciones'),
  ('administrador_general','administrar','categorias'),
  ('administrador_general','consultar','auditoria'),
  ('administrador_general','inhabilitar','expediente'),
  ('administrador_general','restituir','expediente'),
  ('administrador_general','consultar','reporte_institucional'),
  ('administrador_general','exportar','reporte_institucional'),

  ('coordinador_area','consultar','perfil_compartido'),
  ('coordinador_area','consultar','ficha_inicial'),
  ('coordinador_area','crear','ficha_inicial'),
  ('coordinador_area','editar_borrador','ficha_inicial'),
  ('coordinador_area','confirmar','ficha_inicial'),
  ('coordinador_area','consultar','narrativa_ficha_inicial'),
  ('coordinador_area','consultar','ficha_area'),
  ('coordinador_area','crear','ficha_area'),
  ('coordinador_area','editar_borrador','ficha_area'),
  ('coordinador_area','confirmar','ficha_area'),
  ('coordinador_area','corregir_autorizado','ficha_area'),
  ('coordinador_area','aprobar_correccion','ficha_area'),
  ('coordinador_area','revocar_correccion','ficha_area'),
  ('coordinador_area','anular','ficha_area'),
  ('coordinador_area','restituir','ficha_area'),
  ('coordinador_area','consultar','evolucion_area'),
  ('coordinador_area','crear','evolucion_area'),
  ('coordinador_area','corregir_autorizado','evolucion_area'),
  ('coordinador_area','consultar','documento_area'),
  ('coordinador_area','crear','documento_area'),
  ('coordinador_area','anular','documento_area'),
  ('coordinador_area','restituir','documento_area'),
  ('coordinador_area','consultar','reporte_area'),
  ('coordinador_area','exportar','reporte_area'),
  ('coordinador_area','asignar','derivacion_area'),

  ('personal_medico','consultar','informacion_infantil'),
  ('psicologia','consultar','informacion_infantil'),
  ('personal_medico','crear','informacion_infantil'),
  ('psicologia','crear','informacion_infantil'),

  ('coordinacion_albergue','consultar','albergue_estancia'),
  ('coordinacion_albergue','crear','albergue_estancia'),
  ('coordinacion_albergue','confirmar','albergue_estancia'),
  ('coordinacion_albergue','corregir_autorizado','albergue_estancia'),
  ('coordinacion_albergue','consultar','perfil_compartido'),
  ('coordinacion_albergue','consultar','ficha_inicial'),
  ('coordinacion_albergue','crear','ficha_inicial'),
  ('coordinacion_albergue','editar_borrador','ficha_inicial'),
  ('coordinacion_albergue','confirmar','ficha_inicial'),
  ('coordinacion_albergue','consultar','narrativa_ficha_inicial'),
  ('coordinacion_albergue','consultar','reporte_area'),
  ('coordinacion_albergue','exportar','reporte_area'),
  ('trabajador_albergue','consultar','albergue_estancia'),
  ('trabajador_albergue','crear','albergue_estancia'),
  ('trabajador_albergue','solicitar_correccion','albergue_estancia'),
  ('trabajador_albergue','consultar','perfil_compartido'),
  ('trabajador_albergue','consultar','ficha_inicial'),
  ('trabajador_albergue','crear','ficha_inicial'),
  ('trabajador_albergue','editar_borrador','ficha_inicial'),
  ('trabajador_albergue','confirmar','ficha_inicial'),
  ('trabajador_albergue','consultar','narrativa_ficha_inicial'),

  ('coordinacion_guarderia','consultar','perfil_compartido'),
  ('coordinacion_guarderia','consultar','ficha_inicial'),
  ('coordinacion_guarderia','crear','ficha_inicial'),
  ('coordinacion_guarderia','editar_borrador','ficha_inicial'),
  ('coordinacion_guarderia','confirmar','ficha_inicial'),
  ('coordinacion_guarderia','consultar','guarderia_ficha'),
  ('coordinacion_guarderia','crear','guarderia_ficha'),
  ('coordinacion_guarderia','editar_borrador','guarderia_ficha'),
  ('coordinacion_guarderia','confirmar','guarderia_ficha'),
  ('coordinacion_guarderia','aprobar_correccion','guarderia_ficha'),
  ('coordinacion_guarderia','revocar_correccion','guarderia_ficha'),
  ('coordinacion_guarderia','consultar','guarderia_responsable'),
  ('coordinacion_guarderia','crear','guarderia_responsable'),
  ('coordinacion_guarderia','corregir_autorizado','guarderia_responsable'),
  ('coordinacion_guarderia','consultar','reporte_area'),
  ('coordinacion_guarderia','exportar','reporte_area'),

  ('secretaria','consultar','perfil_compartido'),
  ('secretaria','consultar','ficha_inicial'),
  ('secretaria','crear','ficha_inicial'),
  ('secretaria','editar_borrador','ficha_inicial'),
  ('secretaria','confirmar','ficha_inicial'),

  ('trabajadora_guarderia','consultar','perfil_compartido'),
  ('trabajadora_guarderia','consultar','ficha_inicial'),
  ('trabajadora_guarderia','consultar','guarderia_responsable'),

  ('digitalizador_ficha_inicial','consultar','perfil_compartido'),
  ('digitalizador_ficha_inicial','consultar','ficha_inicial'),
  ('digitalizador_ficha_inicial','crear','ficha_inicial'),
  ('digitalizador_ficha_inicial','editar_borrador','ficha_inicial'),
  ('digitalizador_ficha_inicial','confirmar','ficha_inicial'),
  ('digitalizador_ficha_inicial','solicitar_correccion','ficha_inicial'),
  ('digitalizador_area','consultar','perfil_compartido'),
  ('digitalizador_area','consultar','ficha_area'),
  ('digitalizador_area','crear','ficha_area'),
  ('digitalizador_area','editar_borrador','ficha_area'),
  ('digitalizador_area','confirmar','ficha_area'),
  ('digitalizador_area','solicitar_correccion','ficha_area')
), profesionales(rol) AS (VALUES
  ('personal_medico'),('psicologia'),('personal_legal'),('trabajo_social')
), permisos_profesionales(permiso,recurso) AS (VALUES
  ('consultar','perfil_compartido'),('consultar','ficha_inicial'),
  ('crear','ficha_inicial'),('editar_borrador','ficha_inicial'),
  ('confirmar','ficha_inicial'),('consultar','narrativa_ficha_inicial'),
  ('consultar','ficha_area'),('crear','ficha_area'),
  ('editar_borrador','ficha_area'),('confirmar','ficha_area'),
  ('solicitar_correccion','ficha_area'),
  ('corregir_autorizado','ficha_area'),('consultar','evolucion_area'),
  ('crear','evolucion_area'),('corregir_autorizado','evolucion_area'),
  ('consultar','documento_area'),('crear','documento_area')
), completa AS (
  SELECT * FROM matriz
  UNION ALL
  SELECT profesionales.rol,permisos_profesionales.permiso,
         permisos_profesionales.recurso
  FROM profesionales CROSS JOIN permisos_profesionales
)
INSERT INTO new_horizons.rol_permisos_por_recurso(id_rol,id_permisos,id_recursos)
SELECT r.id_rol,p.id_permisos,rec.id_recursos
FROM completa m
JOIN new_horizons.rol r ON r.tipo_rol=m.rol AND r.id_area IS NULL
JOIN new_horizons.permisos p ON p.tipo_permisos=m.permiso
JOIN new_horizons.recursos rec ON rec.tipo_recursos=m.recurso
ON CONFLICT DO NOTHING;

CREATE TABLE new_horizons.usuario_rol_asignacion (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  rol_id bigint NOT NULL REFERENCES new_horizons.rol(id_rol),
  area_id bigint REFERENCES new_horizons.area(id_area),
  es_principal boolean NOT NULL DEFAULT false,
  vigente_desde timestamptz NOT NULL DEFAULT clock_timestamp(),
  vigente_hasta timestamptz,
  asignado_por bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  motivo text NOT NULL,
  revocado_en timestamptz,
  revocado_por bigint REFERENCES new_horizons.usuario(id_usuario),
  motivo_revocacion text,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT ck_usuario_rol_motivo CHECK (length(btrim(motivo))>0),
  CONSTRAINT ck_usuario_rol_vigencia CHECK (vigente_hasta IS NULL OR vigente_hasta>vigente_desde),
  CONSTRAINT ck_usuario_rol_revocacion CHECK (
    (revocado_en IS NULL AND revocado_por IS NULL AND motivo_revocacion IS NULL)
    OR
    (revocado_en IS NOT NULL AND revocado_por IS NOT NULL
      AND length(btrim(motivo_revocacion))>0 AND revocado_en>=vigente_desde)
  )
);
CREATE UNIQUE INDEX uq_usuario_rol_principal_activo
  ON new_horizons.usuario_rol_asignacion(usuario_id)
  WHERE es_principal AND revocado_en IS NULL;
CREATE UNIQUE INDEX uq_usuario_rol_ambito_activo
  ON new_horizons.usuario_rol_asignacion(usuario_id,rol_id,coalesce(area_id,0))
  WHERE revocado_en IS NULL;
CREATE INDEX idx_usuario_rol_vigencia
  ON new_horizons.usuario_rol_asignacion(usuario_id,vigente_desde,vigente_hasta)
  WHERE revocado_en IS NULL;

DROP INDEX IF EXISTS new_horizons.uq_coordinacion_usuario_activa;
CREATE UNIQUE INDEX uq_coordinacion_usuario_area_activa
  ON new_horizons.coordinacion_usuario(usuario_id,area_id)
  WHERE revocado_en IS NULL;

INSERT INTO new_horizons.usuario_rol_asignacion
  (usuario_id,rol_id,area_id,es_principal,asignado_por,motivo)
SELECT u.id_usuario,e.rol_id,r.id_area,true,u.id_usuario,
       'Migración del rol principal heredado'
FROM new_horizons.usuario u
JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado
JOIN new_horizons.rol r ON r.id_rol=e.rol_id
WHERE e.rol_id IS NOT NULL
ON CONFLICT DO NOTHING;

CREATE TABLE new_horizons.consulta_auditoria_detalle (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  revision_registro_id bigint NOT NULL REFERENCES new_horizons.revision_registro(id),
  consultado_por bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  motivo text NOT NULL,
  consultado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT ck_consulta_auditoria_motivo CHECK (length(btrim(motivo))>=3)
);
CREATE INDEX idx_consulta_auditoria_revision
  ON new_horizons.consulta_auditoria_detalle(revision_registro_id,consultado_en DESC);

ALTER TABLE new_horizons.asignacion_expediente
  ADD COLUMN motivo text,
  ADD COLUMN derivacion_id bigint REFERENCES new_horizons.derivacion_area(id),
  ADD CONSTRAINT ck_asignacion_motivo CHECK (motivo IS NULL OR length(btrim(motivo))>0);

ALTER TABLE new_horizons.ficha_atencion
  ADD COLUMN origen_registro varchar(10) NOT NULL DEFAULT 'NUEVO',
  ADD COLUMN sistema_origen text,
  ADD COLUMN referencia_origen text,
  ADD COLUMN migrado_por_usuario_id bigint REFERENCES new_horizons.usuario(id_usuario),
  ADD COLUMN migrado_en timestamptz,
  ADD CONSTRAINT ck_ficha_origen_registro CHECK (origen_registro IN ('NUEVO','MIGRADO')),
  ADD CONSTRAINT ck_ficha_origen_datos CHECK (
    (origen_registro='NUEVO' AND sistema_origen IS NULL AND referencia_origen IS NULL
      AND migrado_por_usuario_id IS NULL AND migrado_en IS NULL)
    OR
    (origen_registro='MIGRADO' AND length(btrim(sistema_origen))>0
      AND length(btrim(referencia_origen))>0
      AND migrado_por_usuario_id IS NOT NULL AND migrado_en IS NOT NULL)
  );

ALTER TABLE new_horizons.formulario_area
  ADD COLUMN origen_registro varchar(10) NOT NULL DEFAULT 'NUEVO',
  ADD COLUMN sistema_origen text,
  ADD COLUMN referencia_origen text,
  ADD COLUMN migrado_por_usuario_id bigint REFERENCES new_horizons.usuario(id_usuario),
  ADD COLUMN migrado_en timestamptz,
  ADD CONSTRAINT ck_formulario_origen_registro CHECK (origen_registro IN ('NUEVO','MIGRADO')),
  ADD CONSTRAINT ck_formulario_origen_datos CHECK (
    (origen_registro='NUEVO' AND sistema_origen IS NULL AND referencia_origen IS NULL
      AND migrado_por_usuario_id IS NULL AND migrado_en IS NULL)
    OR
    (origen_registro='MIGRADO' AND length(btrim(sistema_origen))>0
      AND length(btrim(referencia_origen))>0
      AND migrado_por_usuario_id IS NOT NULL AND migrado_en IS NOT NULL)
  );

CREATE FUNCTION new_horizons.revocar_sesiones_por_asignacion()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (OLD.revocado_en IS NULL AND NEW.revocado_en IS NOT NULL)
     OR (NEW.vigente_hasta IS NOT NULL AND NEW.vigente_hasta<=clock_timestamp()
         AND (OLD.vigente_hasta IS NULL OR OLD.vigente_hasta>clock_timestamp())) THEN
    UPDATE new_horizons.sesion_usuario
       SET revocado_en=clock_timestamp()
     WHERE id_usuario=NEW.usuario_id AND revocado_en IS NULL;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER revocar_sesiones_asignacion
AFTER UPDATE OF revocado_en,vigente_hasta
ON new_horizons.usuario_rol_asignacion
FOR EACH ROW EXECUTE FUNCTION new_horizons.revocar_sesiones_por_asignacion();

COMMIT;
