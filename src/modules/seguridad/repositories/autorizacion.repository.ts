import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

/** Consultas de autorización que dependen de relaciones y vigencia temporal. */
@Injectable()
export class AutorizacionRepository {
  constructor(private readonly dataSource: DataSource) {}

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
