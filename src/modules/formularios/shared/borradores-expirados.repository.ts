import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

import { Usuario } from "../../seguridad/entities/usuario.entity";
import { FormularioAreaEntity } from "./entities/formulario-area.entity";

/** Ejecuta el descarte masivo con reloj y auditoría autoritativos de PostgreSQL. */
@Injectable()
export class BorradoresExpiradosRepository {
  constructor(private readonly dataSource: DataSource) {}

  descartar(
    usuario: string,
    borrador: string,
    descartado: string,
    motivo: string,
  ) {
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
        .getRepository(FormularioAreaEntity)
        .createQueryBuilder()
        .update()
        .set({ estadoCodigo: descartado, motivoCambio: motivo })
        .where("estado_codigo = :borrador", { borrador })
        .andWhere("actualizado_en <= clock_timestamp() - INTERVAL '24 hours'")
        .returning("id")
        .execute();
      return resultado.raw.map((fila: { id: string }) => ({ id: fila.id }));
    });
  }
}
