import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

import { ConsultarAuditoriaDto } from "../dto/consultar-auditoria.dto";

@Injectable()
export class AuditoriaRepository {
  constructor(private readonly dataSource: DataSource) {}

  async listar(filtro: ConsultarAuditoriaDto) {
    const desplazamiento = (filtro.pagina - 1) * filtro.limite;
    const [filas, conteo] = await Promise.all([
      this.dataSource.query(
        `SELECT r.id::text AS id,r.tabla,r.registro_id AS "registroId",
                r.operacion,r.actor_id::text AS "actorId",
                u.nombre_usuario AS "actorUsuario",r.motivo,
                r.registrado_en AS "registradoEn"
         FROM new_horizons.revision_registro r
         JOIN new_horizons.usuario u ON u.id_usuario=r.actor_id
         WHERE ($1::text IS NULL OR r.tabla=$1)
           AND ($2::text IS NULL OR r.registro_id=$2)
         ORDER BY r.registrado_en DESC,r.id DESC
         LIMIT $3 OFFSET $4`,
        [
          filtro.tabla ?? null,
          filtro.registroId ?? null,
          filtro.limite,
          desplazamiento,
        ],
      ),
      this.dataSource.query<Array<{ total: string }>>(
        `SELECT count(*)::text AS total
         FROM new_horizons.revision_registro r
         WHERE ($1::text IS NULL OR r.tabla=$1)
           AND ($2::text IS NULL OR r.registro_id=$2)`,
        [filtro.tabla ?? null, filtro.registroId ?? null],
      ),
    ]);
    return { filas, total: Number(conteo[0]?.total ?? 0) };
  }

  detalle(id: string, usuarioId: string, motivo: string) {
    return this.dataSource.transaction(async (manager) => {
      const [revision] = await manager.query(
        `SELECT r.id::text AS id,r.tabla,r.registro_id AS "registroId",
                r.operacion,r.anterior,r.nuevo,r.actor_id::text AS "actorId",
                u.nombre_usuario AS "actorUsuario",r.motivo,
                r.registrado_en AS "registradoEn"
         FROM new_horizons.revision_registro r
         JOIN new_horizons.usuario u ON u.id_usuario=r.actor_id
         WHERE r.id=$1::bigint`,
        [id],
      );
      if (!revision) return null;
      await manager.query(
        `INSERT INTO new_horizons.consulta_auditoria_detalle
          (revision_registro_id,consultado_por,motivo)
         VALUES($1::bigint,$2::bigint,$3)`,
        [id, usuarioId, motivo],
      );
      return revision;
    });
  }
}
