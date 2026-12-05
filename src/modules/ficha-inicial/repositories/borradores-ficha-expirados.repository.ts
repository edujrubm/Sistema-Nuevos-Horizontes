import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

import { Usuario } from "../../seguridad/entities/usuario.entity";
import { FichaInicialEntity } from "../entities/ficha-inicial.entity";

/** Descarta fichas vencidas sin sacar la auditoría de la transacción. */
@Injectable()
export class BorradoresFichaExpiradosRepository {
  constructor(private readonly dataSource: DataSource) {}

  descartar(usuario: string, motivo: string) {
    return this.dataSource.transaction(async (manager) => {
      const actor = await manager.getRepository(Usuario).findOne({
        select: { id_usuario: true },
        where: { nombre_usuario: usuario },
      });
      if (!actor)
        throw new Error(
          "No existe el actor técnico para el descarte automático.",
        );

      await manager.query(
        "SELECT set_config('new_horizons.actor_id',$1,true),set_config('new_horizons.motivo',$2,true)",
        [actor.id_usuario, motivo],
      );
      const resultado = await manager
        .getRepository(FichaInicialEntity)
        .createQueryBuilder()
        .update()
        .set({ estado: "DESCARTADA" })
        .where("tipo = :tipo", { tipo: "INICIAL" })
        .andWhere("estado = :estado", { estado: "BORRADOR" })
        .andWhere("actualizado_en <= clock_timestamp() - INTERVAL '7 days'")
        .returning("id_ficha_atencion")
        .execute();
      return resultado.raw.map((fila: { id_ficha_atencion: string }) => ({
        id: fila.id_ficha_atencion,
      }));
    });
  }
}
