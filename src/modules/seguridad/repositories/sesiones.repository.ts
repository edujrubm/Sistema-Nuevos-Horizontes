import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";

/** Persistencia de sesiones revocables con tiempo autoritativo de PostgreSQL. */
@Injectable()
export class SesionesRepository {
  constructor(private readonly dataSource: DataSource) {}

  crearConToken(
    sesionId: string,
    usuarioId: string,
    firmar: () => Promise<string>,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await manager.query(
        `INSERT INTO new_horizons.sesion_usuario(id_sesion,id_usuario,expira_en)
         VALUES ($1::uuid,$2::bigint,CURRENT_TIMESTAMP + INTERVAL '15 minutes')`,
        [sesionId, usuarioId],
      );
      return firmar();
    });
  }

  async revocarActual(usuarioId: string, sesionId: string) {
    const resultado = await this.dataSource.query<Array<{ id_sesion: string }>>(
      `UPDATE new_horizons.sesion_usuario
       SET revocado_en=CURRENT_TIMESTAMP
       WHERE id_sesion=$1::uuid AND id_usuario=$2::bigint
         AND revocado_en IS NULL AND expira_en>CURRENT_TIMESTAMP
       RETURNING id_sesion`,
      [sesionId, usuarioId],
    );
    return resultado.length > 0;
  }

  async vigente(sesionId: string, usuarioId: string) {
    const resultado = await this.dataSource.query<Array<{ vigente: boolean }>>(
      `SELECT EXISTS(
         SELECT 1 FROM new_horizons.sesion_usuario
         WHERE id_sesion=$1::uuid AND id_usuario=$2::bigint
           AND revocado_en IS NULL AND expira_en>CURRENT_TIMESTAMP
           AND EXISTS (
             SELECT 1 FROM new_horizons.usuario_rol_asignacion a
             WHERE a.usuario_id=$2::bigint AND a.revocado_en IS NULL
               AND a.vigente_desde<=CURRENT_TIMESTAMP
               AND (a.vigente_hasta IS NULL OR a.vigente_hasta>CURRENT_TIMESTAMP)
           )
       ) AS vigente`,
      [sesionId, usuarioId],
    );
    return resultado[0]?.vigente === true;
  }

  revocarTodas(usuarioId: string, manager: EntityManager) {
    return manager.query(
      `UPDATE new_horizons.sesion_usuario
       SET revocado_en=CURRENT_TIMESTAMP
       WHERE id_usuario=$1::bigint AND revocado_en IS NULL`,
      [usuarioId],
    );
  }
}
