import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { ErrorApi } from "../../../../common/errors/error-api";
import { ListaDto } from "../../../../common/dto/pagina.dto";
import {
  CASO_REFERIDO_Y_ASIGNADO_SQL,
  ROLES_VIGENTES_CASO_SQL,
} from "../../../../common/database/autorizacion-caso-referido";

@Injectable()
export class GuarderiaRepository {
  constructor(private readonly data: DataSource) {}

  /** El selector permite captura en casos asignados y muestra historial según la ficha confirmada. */
  async listarHijos(
    beneficiariaId: string,
    filtro: ListaDto,
    confirmado: string,
    actorId: string,
  ) {
    return this.data.transaction("REPEATABLE READ", async (manager) => {
      const roles = ROLES_VIGENTES_CASO_SQL.replaceAll(
        ":actorId",
        "$2::bigint",
      );
      const [acceso] = await manager.query<
        Array<{ id: string; inscribir: boolean; historial: boolean }>
      >(
        `WITH roles AS (${roles})
         SELECT expediente.id_expediente::text AS id,
           COALESCE(bool_or(expediente.activo AND roles.id_area=tipo.area_id
             AND p.tipo_permisos='inscribir' AND r.tipo_recursos='datos_infantiles'
             AND ${CASO_REFERIDO_Y_ASIGNADO_SQL}),false) AS inscribir,
           COALESCE(bool_or(p.tipo_permisos='consultar' AND (
             r.tipo_recursos='expediente_completo'
             OR (roles.id_area=tipo.area_id AND r.tipo_recursos='fichas_area')
           )),false) AS historial
         FROM new_horizons.expediente expediente
         JOIN new_horizons.tipo_formulario tipo ON tipo.codigo='GUARDERIA'
         CROSS JOIN roles
         JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=roles.rol_id
         JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
         JOIN new_horizons.recursos r ON r.id_recursos=rp.id_recursos
         WHERE expediente.beneficiaria_id=$1::bigint
         GROUP BY expediente.id_expediente`,
        [beneficiariaId, actorId],
      );
      if (!acceso || (!acceso.inscribir && !acceso.historial))
        throw new ErrorApi("REGISTRO_NO_ENCONTRADO");

      // La consulta histórica muestra la identidad declarada en la ficha, acotada a esa atención.
      const seleccion = `SELECT n.nino_id::text AS "ninoId",
           CASE WHEN $3::boolean AND n.activo THEN n.nombre ELSE ficha.nombre_atencion END AS nombre,
           (CASE WHEN $3::boolean AND n.activo THEN n.fecha_nac ELSE ficha.fecha_nacimiento_atencion END)::text AS "fechaNac",
           n.expediente_id::text AS "expedienteId",
           $3::boolean AND n.activo AS "puedeInscribir", ficha.id IS NOT NULL AS inscrito
         FROM new_horizons.nino n
         LEFT JOIN LATERAL (
           SELECT f.id,f.nombre_atencion,f.fecha_nacimiento_atencion
           FROM new_horizons.formulario_area f
           JOIN new_horizons.ficha_guarderia g ON g.formulario_id=f.id
           WHERE f.nino_id=n.nino_id AND f.expediente_id=n.expediente_id
             AND f.tipo='GUARDERIA' AND f.estado_codigo=$2
           ORDER BY f.fecha_atencion DESC,f.id DESC LIMIT 1
         ) ficha ON true
         WHERE n.expediente_id=$1::bigint
           AND (($3::boolean AND n.activo) OR ($4::boolean AND ficha.id IS NOT NULL))`;

      const parametros = [
        acceso.id,
        confirmado,
        acceso.inscribir,
        acceso.historial,
      ];
      const [conteo] = await manager.query<Array<{ total: number }>>(
        `SELECT count(*)::int AS total FROM (${seleccion}) autorizados`,
        parametros,
      );
      if (!conteo.total && !acceso.inscribir)
        throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
      const datos = await manager.query(
        `${seleccion} ORDER BY n.nino_id LIMIT $5 OFFSET $6`,
        [...parametros, filtro.limite, (filtro.pagina - 1) * filtro.limite],
      );
      return {
        datos,
        pagina: filtro.pagina,
        limite: filtro.limite,
        total: conteo.total,
      };
    });
  }
}
