import { EntityManager, IsNull, Raw } from "typeorm";
import { UsuarioRolAsignacion } from "../entities/usuario-rol-asignacion.entity";
import { establecerActorAutenticado } from "../../../common/database/actor-autenticado";
import { BadRequestException, NotFoundException, ConflictException } from "@nestjs/common";

/** Consulta preparada para la migración propuesta; recibe la conexión del caso de uso. */
export class AsignacionesRolRepository {
  /** El llamador aporta la transacción: revocación y sesiones confirman juntas. */
  async revocar(manager: EntityManager, id: string, actorId: string, motivo: string) {
    if (!motivo.trim()) throw new BadRequestException("Indica el motivo de revocación");
    const repository = manager.getRepository(UsuarioRolAsignacion);
    const asignacion = await repository.findOne({ where: { id }, lock: { mode: "pessimistic_write" } });
    if (!asignacion) throw new NotFoundException("Asignación no encontrada");
    if (asignacion.revocado_en) throw new ConflictException("La asignación ya está revocada");
    await establecerActorAutenticado(manager, actorId, motivo.trim());
    await repository.createQueryBuilder().update().set({
      revocado_en: () => "CURRENT_TIMESTAMP",
      revocado_por: actorId,
      motivo_revocacion: motivo.trim(),
    }).where("id = :id", { id }).execute();
    await manager.createQueryBuilder().update("new_horizons.sesion_usuario").set({
      revocado_en: () => "CURRENT_TIMESTAMP", refresh_token_hash: null,
    }).where("id_usuario = :usuarioId", { usuarioId: asignacion.usuario_id })
      .andWhere("revocado_en IS NULL").execute();
    return { id, usuarioId: asignacion.usuario_id };
  }

  /** Solo añade roles secundarios; el rol principal heredado no se reemplaza. */
  async agregar(manager: EntityManager, entrada: {
    usuarioId: string; rolId: string; areaId: string | null;
    actorId: string; motivo: string; vigenteHasta: Date | null;
  }) {
    if (!entrada.motivo.trim()) throw new BadRequestException("Indica el motivo de la asignación");
    await establecerActorAutenticado(manager, entrada.actorId, entrada.motivo.trim());
    const repository = manager.getRepository(UsuarioRolAsignacion);
    return repository.save(repository.create({
      usuario_id: entrada.usuarioId, rol_id: entrada.rolId, area_id: entrada.areaId,
      es_principal: false, asignado_por: entrada.actorId, motivo: entrada.motivo.trim(),
      vigente_hasta: entrada.vigenteHasta,
    }));
  }

  vigentes(manager: EntityManager, usuarioId: string) {
    return manager.getRepository(UsuarioRolAsignacion).find({
      where: {
        usuario_id: usuarioId,
        revocado_en: IsNull(),
        vigente_desde: Raw((columna) => `${columna} <= CURRENT_TIMESTAMP`),
        vigente_hasta: Raw((columna) => `(${columna} IS NULL OR ${columna} > CURRENT_TIMESTAMP)`),
      },
      order: { es_principal: "DESC", id: "ASC" },
    });
  }
}
