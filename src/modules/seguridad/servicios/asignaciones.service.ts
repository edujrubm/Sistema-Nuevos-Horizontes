import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { AsignacionesRolRepository } from "../repositories/asignaciones-rol.repository";
import { Usuario } from "../entities/usuario.entity";
import { Rol } from "../entities/rol.entity";

export interface NuevaAsignacion {
  usuarioId: string; rolId: string; areaId: string | null; motivo: string; vigenteHasta: Date | null;
}

/** Operaciones adicionales: no cambia el rol principal del empleado. */
@Injectable()
export class AsignacionesService {
  constructor(private readonly db: DataSource) {}

  async asignar(entrada: NuevaAsignacion, actorId: string) {
    try {
      return await this.db.transaction(async (manager) => {
      const usuario = await manager.getRepository(Usuario).findOne({ where: { id_usuario: entrada.usuarioId }, lock: { mode: "pessimistic_write" } });
      if (!usuario?.activo) throw new NotFoundException("Cuenta activa no encontrada");
      const rol = await manager.getRepository(Rol).findOne({ where: { id_rol: entrada.rolId } });
      if (!rol) throw new NotFoundException("Rol no encontrado");
      if (rol.id_area !== entrada.areaId) throw new BadRequestException("El área no corresponde al rol seleccionado");
      if (rol.tipo_rol?.startsWith("digitalizador_") && !entrada.vigenteHasta) {
        throw new BadRequestException("Digitalización requiere fecha de vencimiento");
      }
      if (entrada.vigenteHasta) {
        const [{ ahora }] = await manager.query<Array<{ ahora: Date }>>("SELECT CURRENT_TIMESTAMP AS ahora");
        if (!Number.isFinite(entrada.vigenteHasta.getTime()) || entrada.vigenteHasta <= new Date(ahora)) {
          throw new BadRequestException("La fecha de vencimiento debe ser futura");
        }
      }
      return new AsignacionesRolRepository().agregar(manager, { ...entrada, actorId });
      });
    } catch (error) {
      const original = error as { driverError?: { code?: string; constraint?: string }; code?: string; constraint?: string };
      const postgres = original?.driverError ?? original;
      if (postgres?.code === "23505" && postgres.constraint === "uq_usuario_rol_ambito_activo") {
        throw new ConflictException("Ya existe una asignación abierta para este rol y ámbito");
      }
      throw error;
    }
  }

  revocar(id: string, actorId: string, motivo: string) {
    return this.db.transaction((manager) => new AsignacionesRolRepository().revocar(manager, id, actorId, motivo));
  }
}
