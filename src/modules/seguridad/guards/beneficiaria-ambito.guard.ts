import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";

import { DataSource } from "typeorm";

import { RequestAutenticado } from "./jwt-auth.guard";

@Injectable()
export class BeneficiariaAmbitoGuard implements CanActivate {
  constructor(private readonly dataSource: DataSource) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestAutenticado>();

    const usuario = request.usuario;

    if (!usuario) {
      throw new ForbiddenException("No se encontró una identidad autenticada");
    }

    const beneficiariaId = request.params.id;

    if (
      typeof beneficiariaId !== "string" ||
      !/^[1-9]\d{0,18}$/.test(beneficiariaId) ||
      BigInt(beneficiariaId) > 9223372036854775807n
    ) {
      throw new ForbiddenException("Identificador de beneficiaria inválido");
    }

    // El acceso al expediente completo depende de la capacidad aprobada,
    // no de un nombre de rol ni de una identidad enviada por el cliente.
    const accesoCompleto: Array<{ autorizado: boolean }> = await this.dataSource.query(
      `SELECT EXISTS (
        SELECT 1 FROM new_horizons.rol_permisos_por_recurso rp
        JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
        JOIN new_horizons.recursos r ON r.id_recursos=rp.id_recursos
        WHERE rp.id_rol=$1::bigint AND p.tipo_permisos=$2 AND r.tipo_recursos=$3
      ) AS autorizado`,
      [usuario.id_rol, "consultar", "expediente_completo"],
    );
    if (accesoCompleto[0]?.autorizado === true) {
      return true;
    }

    // Los perfiles sin área no obtienen acceso
    // automático a información personal.
    if (!usuario.id_area) {
      throw new ForbiddenException("No tiene un área autorizada");
    }

    const resultado: Array<{ autorizado: boolean }> =
      await this.dataSource.query(
        `
        SELECT EXISTS (
          SELECT 1
          FROM new_horizons.expediente e
          INNER JOIN new_horizons.asignacion_expediente ae
            ON ae.expediente_id = e.id_expediente
          WHERE e.beneficiaria_id = $1::bigint
            AND ae.empleado_id = $2::bigint
            AND ae.area_id = $3::bigint
            AND ae.fecha_inicio <= CURRENT_TIMESTAMP
            AND (
              ae.fecha_fin IS NULL
              OR ae.fecha_fin > CURRENT_TIMESTAMP
            )
        ) AS autorizado
        `,
        [beneficiariaId, usuario.id_empleado, usuario.id_area],
      );

    if (resultado[0]?.autorizado !== true) {
      throw new ForbiddenException(
        "No tiene acceso al expediente de esta beneficiaria",
      );
    }

    return true;
  }
}
