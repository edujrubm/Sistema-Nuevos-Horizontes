import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

export interface AsignacionRolActiva {
  id: string;
  rolId: string;
  tipoRol: string;
  areaId: string | null;
  esPrincipal: boolean;
  vigenteHasta: string | null;
}

/** Consultas de autorización que dependen de relaciones y vigencia temporal. */
@Injectable()
export class AutorizacionRepository {
  constructor(private readonly dataSource: DataSource) {}

  asignacionesVigentes(usuarioId: string) {
    return this.dataSource.query<AsignacionRolActiva[]>(
      `SELECT a.id::text AS id,r.id_rol::text AS "rolId",
              r.tipo_rol AS "tipoRol",a.area_id::text AS "areaId",
              a.es_principal AS "esPrincipal",
              a.vigente_hasta::text AS "vigenteHasta"
       FROM new_horizons.usuario_rol_asignacion a
       JOIN new_horizons.rol r ON r.id_rol=a.rol_id
       WHERE a.usuario_id=$1::bigint AND a.revocado_en IS NULL
         AND a.vigente_desde<=CURRENT_TIMESTAMP
         AND (a.vigente_hasta IS NULL OR a.vigente_hasta>CURRENT_TIMESTAMP)
       ORDER BY a.es_principal DESC,a.id`,
      [usuarioId],
    );
  }

  async permisosVigentes(usuarioId: string) {
    return this.dataSource.query<
      Array<{ permiso: string; recurso: string; areaId: string | null }>
    >(
      `SELECT DISTINCT p.tipo_permisos AS permiso,
              rec.tipo_recursos AS recurso,a.area_id::text AS "areaId"
       FROM new_horizons.usuario_rol_asignacion a
       JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=a.rol_id
       JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
       JOIN new_horizons.recursos rec ON rec.id_recursos=rp.id_recursos
       WHERE a.usuario_id=$1::bigint AND a.revocado_en IS NULL
         AND a.vigente_desde<=CURRENT_TIMESTAMP
         AND (a.vigente_hasta IS NULL OR a.vigente_hasta>CURRENT_TIMESTAMP)
       ORDER BY rec.tipo_recursos,p.tipo_permisos,a.area_id NULLS FIRST`,
      [usuarioId],
    );
  }

  async tienePermiso(rolId: string, permiso: string, recurso: string) {
    const resultado = await this.dataSource.query<
      Array<{ autorizado: boolean }>
    >(
      `SELECT EXISTS(
         SELECT 1
         FROM new_horizons.rol_permisos_por_recurso rp
         JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
         JOIN new_horizons.recursos r ON r.id_recursos=rp.id_recursos
         WHERE rp.id_rol=$1::bigint AND p.tipo_permisos=$2
           AND r.tipo_recursos=$3
       ) AS autorizado`,
      [rolId, permiso, recurso],
    );
    return resultado[0]?.autorizado === true;
  }

  async tienePermisoUsuario(
    usuarioId: string,
    permiso: string,
    recurso: string,
    areaId?: string,
  ) {
    const resultado = await this.dataSource.query<
      Array<{ autorizado: boolean }>
    >(
      `SELECT EXISTS(
         SELECT 1
         FROM new_horizons.usuario_rol_asignacion a
         JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=a.rol_id
         JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
         JOIN new_horizons.recursos r ON r.id_recursos=rp.id_recursos
         WHERE a.usuario_id=$1::bigint AND p.tipo_permisos=$2
           AND r.tipo_recursos=$3 AND a.revocado_en IS NULL
           AND a.vigente_desde<=CURRENT_TIMESTAMP
           AND (a.vigente_hasta IS NULL OR a.vigente_hasta>CURRENT_TIMESTAMP)
           AND ($4::bigint IS NULL OR a.area_id=$4::bigint)
       ) AS autorizado`,
      [usuarioId, permiso, recurso, areaId ?? null],
    );
    return resultado[0]?.autorizado === true;
  }

  async coordinaArea(usuarioId: string, areaId: string) {
    const resultado = await this.dataSource.query<
      Array<{ autorizado: boolean }>
    >(
      `SELECT EXISTS(
         SELECT 1
         FROM new_horizons.usuario_rol_asignacion a
         JOIN new_horizons.rol r ON r.id_rol=a.rol_id
         WHERE a.usuario_id=$1::bigint AND a.area_id=$2::bigint
           AND r.tipo_rol IN ('coordinador_area','coordinacion_albergue')
           AND a.revocado_en IS NULL AND a.vigente_desde<=CURRENT_TIMESTAMP
           AND (a.vigente_hasta IS NULL OR a.vigente_hasta>CURRENT_TIMESTAMP)
       ) AS autorizado`,
      [usuarioId, areaId],
    );
    return resultado[0]?.autorizado === true;
  }

  async tieneAsignacionExpediente(
    empleadoId: string,
    expedienteId: string,
    areaId: string,
  ) {
    const resultado = await this.dataSource.query<
      Array<{ autorizado: boolean }>
    >(
      `SELECT EXISTS(
         SELECT 1 FROM new_horizons.asignacion_expediente ae
         WHERE ae.empleado_id=$1::bigint AND ae.expediente_id=$2::bigint
           AND ae.area_id=$3::bigint AND ae.fecha_inicio<=CURRENT_TIMESTAMP
           AND (ae.fecha_fin IS NULL OR ae.fecha_fin>CURRENT_TIMESTAMP)
       ) AS autorizado`,
      [empleadoId, expedienteId, areaId],
    );
    return resultado[0]?.autorizado === true;
  }

  async tieneAccesoBeneficiaria(
    beneficiariaId: string,
    empleadoId: string,
    areaId: string,
  ) {
    const resultado = await this.dataSource.query<
      Array<{ autorizado: boolean }>
    >(
      `SELECT EXISTS(
         SELECT 1
         FROM new_horizons.expediente e
         JOIN new_horizons.asignacion_expediente ae
           ON ae.expediente_id=e.id_expediente
         WHERE e.beneficiaria_id=$1::bigint AND ae.empleado_id=$2::bigint
           AND ae.area_id=$3::bigint AND ae.fecha_inicio<=CURRENT_TIMESTAMP
           AND (ae.fecha_fin IS NULL OR ae.fecha_fin>CURRENT_TIMESTAMP)
       ) AS autorizado`,
      [beneficiariaId, empleadoId, areaId],
    );
    return resultado[0]?.autorizado === true;
  }
}
