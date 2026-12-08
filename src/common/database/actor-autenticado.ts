import { UnauthorizedException } from "@nestjs/common";
import { EntityManager } from "typeorm";

/** Vincula la auditoría a la identidad verificada, en la transacción de escritura. */
export async function establecerActorAutenticado(
  manager: EntityManager,
  actorId: string,
  motivo: string,
): Promise<void> {
  if (typeof actorId !== "string" || !/^[1-9]\d{0,18}$/.test(actorId) || BigInt(actorId) > 9223372036854775807n) {
    throw new UnauthorizedException("Se requiere una identidad autenticada válida");
  }
  await manager.query("SELECT set_config('new_horizons.actor_id', $1, true)", [actorId]);
  await manager.query("SELECT set_config('new_horizons.motivo', $1, true)", [motivo]);
}
