import { DataSource, EntityManager, In } from "typeorm";

import type { FormularioAreaRow } from "./contracts/formulario-area-row";
import { ListarFormulariosDto } from "./dto/listar-formularios.dto";
import {
  AreaFormularioEntity,
  EstadoFormularioEntity,
} from "./entities/formulario-catalogos.entity";
import { TipoFormularioEntity } from "./entities/tipo-formulario.entity";

const detalleSql = `new_horizons.local_json_seguro(COALESCE(
  to_jsonb(pm) - 'formulario_id',
  to_jsonb(pn) - 'formulario_id',
  to_jsonb(fs) - 'formulario_id',
  to_jsonb(cm) - 'formulario_id',
  to_jsonb(fl) - 'formulario_id',
  to_jsonb(rl) - 'formulario_id',
  to_jsonb(fg) - 'formulario_id',
  '{}'::jsonb
))`;

const selectFormularioSql = `SELECT f.id::text AS id,
    f.expediente_id::text AS "expedienteId",
    f.nino_id::text AS "ninoId",
    tf.area_id::text AS "areaId", a.nombre_area AS area,
    f.tipo, f.estado_codigo AS estado,
    f.fecha_atencion AS "fechaAtencion",
    f.profesional_id::text AS "profesionalId",
    f.capturado_por::text AS "capturadoPor",
    f.creado_en AS "creadoEn", f.actualizado_en AS "actualizadoEn",
    f.version, ${detalleSql} AS detalle,
    CASE WHEN pem.formulario_id IS NULL THEN NULL
      ELSE to_jsonb(pem) - 'formulario_id' END AS "examenMental"
  FROM new_horizons.formulario_area f
  JOIN new_horizons.tipo_formulario tf ON tf.codigo=f.tipo
  JOIN new_horizons.area a ON a.id_area=tf.area_id
  LEFT JOIN new_horizons.psicologia_mujer pm ON pm.formulario_id=f.id
  LEFT JOIN new_horizons.psicologia_ninez pn ON pn.formulario_id=f.id
  LEFT JOIN new_horizons.ficha_social fs ON fs.formulario_id=f.id
  LEFT JOIN new_horizons.consulta_medica cm ON cm.formulario_id=f.id
  LEFT JOIN new_horizons.ficha_legal fl ON fl.formulario_id=f.id
  LEFT JOIN new_horizons.referencia_legal rl ON rl.formulario_id=f.id
  LEFT JOIN new_horizons.ficha_guarderia fg ON fg.formulario_id=f.id
  LEFT JOIN new_horizons.psicologia_examen_mental pem ON pem.formulario_id=f.id`;

/** Lista formularios genéricos sin interferir con adaptadores especializados. */
export function listarFormulariosGenericos(
  dataSource: DataSource,
  beneficiariaId: string,
  filtro: ListarFormulariosDto,
  estadoDescartado: string,
) {
  const condiciones = [
    "e.beneficiaria_id = $1::bigint",
    "f.estado_codigo <> $2",
  ];
  const parametros: unknown[] = [beneficiariaId, estadoDescartado];
  if (filtro.cursor) {
    parametros.push(filtro.cursor);
    condiciones.push(`f.id > $${parametros.length}::bigint`);
  }
  if (filtro.areaId) {
    parametros.push(filtro.areaId);
    condiciones.push(`tf.area_id = $${parametros.length}::bigint`);
  }
  if (filtro.tipo) {
    parametros.push(filtro.tipo);
    condiciones.push(`f.tipo = $${parametros.length}`);
  }
  parametros.push(filtro.limite + 1);
  return dataSource.query<FormularioAreaRow[]>(
    `${selectFormularioSql}
     JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
     WHERE ${condiciones.join(" AND ")}
     ORDER BY f.id ASC LIMIT $${parametros.length}`,
    parametros,
  );
}

/** Recupera un formulario genérico dentro del ejecutor indicado. */
export async function obtenerFormularioGenerico(
  executor: EntityManager,
  id: string,
) {
  const rows = await executor.query<FormularioAreaRow[]>(
    `${selectFormularioSql} WHERE f.id=$1::bigint`,
    [id],
  );
  return rows[0] ?? null;
}

/** Lee el catálogo de tipos junto con su área normalizada. */
export function listarTiposFormulario(dataSource: DataSource) {
  return dataSource
    .getRepository(TipoFormularioEntity)
    .createQueryBuilder("tipo")
    .innerJoin(AreaFormularioEntity, "area", "area.id = tipo.areaId")
    .select("tipo.codigo", "codigo")
    .addSelect("tipo.descripcion", "descripcion")
    .addSelect("tipo.areaId", "areaId")
    .addSelect("area.nombre", "area")
    .orderBy("area.nombre", "ASC")
    .addOrderBy("tipo.codigo", "ASC")
    .getRawMany<{
      codigo: string;
      descripcion: string;
      areaId: string;
      area: string;
    }>();
}

/** Lee únicamente los estados configurados para el flujo de formularios. */
export function listarEstadosFormulario(
  dataSource: DataSource,
  estados: readonly [string, string, string],
) {
  return dataSource.getRepository(EstadoFormularioEntity).find({
    select: { codigo: true, descripcion: true },
    where: { codigo: In([...estados]) },
    order: { codigo: "ASC" },
  });
}
