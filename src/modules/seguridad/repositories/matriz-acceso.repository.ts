import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";

import {
  AsignarExpedienteDto,
  AsignarRolDto,
} from "../dto/asignacion-acceso.dto";

const ROLES_CON_AMBITO = new Set([
  "coordinador_area",
  "personal_medico",
  "psicologia",
  "personal_legal",
  "trabajo_social",
  "coordinacion_albergue",
  "trabajador_albergue",
  "coordinacion_guarderia",
  "trabajadora_guarderia",
  "digitalizador_area",
]);

const ROLES_TEMPORALES = new Set([
  "digitalizador_ficha_inicial",
  "digitalizador_area",
]);

/** Escrituras administrativas de roles y asignaciones con auditoría atómica. */
@Injectable()
export class MatrizAccesoRepository {
  constructor(private readonly dataSource: DataSource) {}

  catalogoRoles() {
    return this.dataSource.query<
      Array<{ id: string; codigo: string; descripcion: string | null }>
    >(
      `SELECT id_rol::text AS id,tipo_rol AS codigo,descripcion
       FROM new_horizons.rol
       WHERE tipo_rol IS NOT NULL
       ORDER BY tipo_rol`,
    );
  }

  asignacionesUsuario(usuarioId: string) {
    return this.dataSource.query(
      `SELECT a.id::text AS id,r.tipo_rol AS "rolCodigo",
              a.area_id::text AS "areaId",ar.nombre_area AS area,
              a.es_principal AS "esPrincipal",
              a.vigente_desde AS "vigenteDesde",
              a.vigente_hasta AS "vigenteHasta",
              a.revocado_en AS "revocadoEn",a.motivo
       FROM new_horizons.usuario_rol_asignacion a
       JOIN new_horizons.rol r ON r.id_rol=a.rol_id
       LEFT JOIN new_horizons.area ar ON ar.id_area=a.area_id
       WHERE a.usuario_id=$1::bigint
       ORDER BY a.revocado_en NULLS FIRST,a.es_principal DESC,a.id`,
      [usuarioId],
    );
  }

  async asignarRol(
    usuarioId: string,
    entrada: AsignarRolDto,
    administradorId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const [usuario] = await manager.query<Array<{ empleadoId: string }>>(
        `SELECT id_empleado::text AS "empleadoId"
         FROM new_horizons.usuario WHERE id_usuario=$1::bigint FOR UPDATE`,
        [usuarioId],
      );
      if (!usuario) return { estado: "USUARIO_NO_EXISTE" as const };
      const [rol] = await manager.query<Array<{ id: string }>>(
        `SELECT id_rol::text AS id FROM new_horizons.rol
         WHERE tipo_rol=$1 AND id_area IS NULL`,
        [entrada.rolCodigo],
      );
      if (!rol) return { estado: "ROL_NO_EXISTE" as const };
      const requiereArea = ROLES_CON_AMBITO.has(entrada.rolCodigo);
      if (requiereArea !== Boolean(entrada.areaId))
        return { estado: "AMBITO_INVALIDO" as const };
      if (entrada.areaId) {
        const [area] = await manager.query(
          `SELECT 1 FROM new_horizons.area WHERE id_area=$1::bigint`,
          [entrada.areaId],
        );
        if (!area) return { estado: "AREA_NO_EXISTE" as const };
      }
      if (ROLES_TEMPORALES.has(entrada.rolCodigo) && !entrada.vigenteHasta)
        return { estado: "VIGENCIA_REQUERIDA" as const };
      if (
        entrada.vigenteHasta &&
        new Date(entrada.vigenteHasta).getTime() <= Date.now()
      )
        return { estado: "VIGENCIA_INVALIDA" as const };
      if (entrada.esPrincipal) {
        const [principal] = await manager.query(
          `SELECT 1 FROM new_horizons.usuario_rol_asignacion
           WHERE usuario_id=$1::bigint AND es_principal AND revocado_en IS NULL`,
          [usuarioId],
        );
        if (principal) return { estado: "PRINCIPAL_EXISTENTE" as const };
      }
      const [existente] = await manager.query(
        `SELECT 1 FROM new_horizons.usuario_rol_asignacion
         WHERE usuario_id=$1::bigint AND rol_id=$2::bigint
           AND area_id IS NOT DISTINCT FROM $3::bigint AND revocado_en IS NULL`,
        [usuarioId, rol.id, entrada.areaId ?? null],
      );
      if (existente) return { estado: "ASIGNACION_EXISTENTE" as const };

      await this.contexto(manager, administradorId, entrada.motivo);
      const [asignacion] = await manager.query<Array<{ id: string }>>(
        `INSERT INTO new_horizons.usuario_rol_asignacion
          (usuario_id,rol_id,area_id,es_principal,vigente_hasta,asignado_por,motivo)
         VALUES($1::bigint,$2::bigint,$3::bigint,$4,$5::timestamptz,$6::bigint,$7)
         RETURNING id::text AS id`,
        [
          usuarioId,
          rol.id,
          entrada.areaId ?? null,
          entrada.esPrincipal ?? false,
          entrada.vigenteHasta ?? null,
          administradorId,
          entrada.motivo,
        ],
      );
      if (entrada.esPrincipal) {
        await manager.query(
          `UPDATE new_horizons.empleado SET rol_id=$2::bigint
           WHERE id_empleado=$1::bigint`,
          [usuario.empleadoId, rol.id],
        );
      }
      if (
        entrada.areaId &&
        [
          "coordinador_area",
          "coordinacion_albergue",
          "coordinacion_guarderia",
        ].includes(entrada.rolCodigo)
      ) {
        await manager.query(
          `INSERT INTO new_horizons.coordinacion_usuario
            (usuario_id,area_id,asignado_por)
           VALUES($1::bigint,$2::bigint,$3::bigint)`,
          [usuarioId, entrada.areaId, administradorId],
        );
      }
      await this.auditar(
        manager,
        asignacion.id,
        administradorId,
        entrada.motivo,
        {
          usuarioId,
          rolCodigo: entrada.rolCodigo,
          areaId: entrada.areaId ?? null,
          vigenteHasta: entrada.vigenteHasta ?? null,
        },
      );
      return { estado: "ASIGNADA" as const, id: asignacion.id };
    });
  }

  async revocarRol(
    asignacionId: string,
    administradorId: string,
    motivo: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const [asignacion] = await manager.query<
        Array<{
          id: string;
          usuarioId: string;
          areaId: string | null;
          rolCodigo: string;
          revocadoEn: string | null;
        }>
      >(
        `SELECT a.id::text AS id,a.usuario_id::text AS "usuarioId",
                a.area_id::text AS "areaId",r.tipo_rol AS "rolCodigo",
                a.revocado_en::text AS "revocadoEn"
         FROM new_horizons.usuario_rol_asignacion a
         JOIN new_horizons.rol r ON r.id_rol=a.rol_id
         WHERE a.id=$1::bigint FOR UPDATE`,
        [asignacionId],
      );
      if (!asignacion) return "NO_EXISTE" as const;
      if (asignacion.revocadoEn) return "YA_REVOCADA" as const;
      await this.contexto(manager, administradorId, motivo);
      await manager.query(
        `UPDATE new_horizons.usuario_rol_asignacion
         SET revocado_en=clock_timestamp(),revocado_por=$2::bigint,
             motivo_revocacion=$3
         WHERE id=$1::bigint`,
        [asignacionId, administradorId, motivo],
      );
      if (
        asignacion.areaId &&
        [
          "coordinador_area",
          "coordinacion_albergue",
          "coordinacion_guarderia",
        ].includes(asignacion.rolCodigo)
      ) {
        await manager.query(
          `UPDATE new_horizons.coordinacion_usuario
           SET revocado_en=clock_timestamp()
           WHERE usuario_id=$1::bigint AND area_id=$2::bigint
             AND revocado_en IS NULL`,
          [asignacion.usuarioId, asignacion.areaId],
        );
      }
      await this.auditar(manager, asignacionId, administradorId, motivo, {
        revocada: true,
      });
      return "REVOCADA" as const;
    });
  }

  async asignarExpediente(
    expedienteId: string,
    entrada: AsignarExpedienteDto,
    coordinadorId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const [valido] = await manager.query(
        `SELECT 1
         FROM new_horizons.expediente e,new_horizons.empleado emp,new_horizons.area a
         WHERE e.id_expediente=$1::bigint AND emp.id_empleado=$2::bigint
           AND a.id_area=$3::bigint`,
        [expedienteId, entrada.empleadoId, entrada.areaId],
      );
      if (!valido) return { estado: "REFERENCIA_INVALIDA" as const };
      if (entrada.derivacionId) {
        const [derivacion] = await manager.query(
          `SELECT 1 FROM new_horizons.derivacion_area
           WHERE id=$1::bigint AND expediente_id=$2::bigint`,
          [entrada.derivacionId, expedienteId],
        );
        if (!derivacion) return { estado: "DERIVACION_INVALIDA" as const };
      }
      const [existente] = await manager.query(
        `SELECT 1 FROM new_horizons.asignacion_expediente
         WHERE empleado_id=$1::bigint AND expediente_id=$2::bigint
           AND area_id=$3::bigint AND fecha_fin IS NULL`,
        [entrada.empleadoId, expedienteId, entrada.areaId],
      );
      if (existente) return { estado: "ASIGNACION_EXISTENTE" as const };
      await this.contexto(manager, coordinadorId, entrada.motivo);
      const [fila] = await manager.query<Array<{ id: string }>>(
        `INSERT INTO new_horizons.asignacion_expediente
          (empleado_id,expediente_id,area_id,fecha_fin,asignado_por,motivo,derivacion_id)
         VALUES($1::bigint,$2::bigint,$3::bigint,$4::timestamptz,
                $5::bigint,$6,$7::bigint)
         RETURNING id_asignacion::text AS id`,
        [
          entrada.empleadoId,
          expedienteId,
          entrada.areaId,
          entrada.vigenteHasta ?? null,
          coordinadorId,
          entrada.motivo,
          entrada.derivacionId ?? null,
        ],
      );
      await this.auditar(
        manager,
        fila.id,
        coordinadorId,
        entrada.motivo,
        {
          expedienteId,
          empleadoId: entrada.empleadoId,
          areaId: entrada.areaId,
          derivacionId: entrada.derivacionId ?? null,
        },
        "asignacion_expediente",
      );
      return { estado: "ASIGNADA" as const, id: fila.id };
    });
  }

  private contexto(manager: EntityManager, actorId: string, motivo: string) {
    return manager.query(
      `SELECT set_config('new_horizons.actor_id',$1,true),
              set_config('new_horizons.motivo',$2,true)`,
      [actorId, motivo],
    );
  }

  private auditar(
    manager: EntityManager,
    registroId: string,
    actorId: string,
    motivo: string,
    nuevo: Record<string, unknown>,
    tabla = "usuario_rol_asignacion",
  ) {
    return manager.query(
      `INSERT INTO new_horizons.revision_registro
        (tabla,registro_id,operacion,anterior,nuevo,actor_id,motivo)
       VALUES($1,$2,'INSERT',NULL,$3::jsonb,$4::bigint,$5)`,
      [tabla, registroId, JSON.stringify(nuevo), actorId, motivo],
    );
  }
}
