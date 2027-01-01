import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";

import { Reflector } from "@nestjs/core";
import { DataSource } from "typeorm";

import { RequestAutenticado } from "./jwt-auth.guard";
import { PUBLICO_KEY } from "../decorators/publico.decorator";
import { SOLO_SESION_KEY } from "../decorators/solo-sesion.decorator";
import { REQUIERE_AMBITO_KEY, AmbitoRequerido } from "../decorators/requiere-ambito.decorator";

import {
  PermisoRequerido,
  REQUIERE_PERMISO_KEY,
} from "../decorators/requiere-permiso.decorator";

@Injectable()
export class PermisosGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly dataSource: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const destinos = [context.getHandler(), context.getClass()];
    const permisoRequerido = this.reflector.getAllAndOverride<PermisoRequerido | undefined>(REQUIERE_PERMISO_KEY, destinos);
    // Una política explícita nunca debe quedar anulada por un controlador público.
    if (!permisoRequerido && this.reflector.getAllAndOverride<boolean>(PUBLICO_KEY, destinos)) return true;

    const request = context.switchToHttp().getRequest<RequestAutenticado>();
    const usuario = request.usuario;
    if (!usuario) {
      throw new ForbiddenException("No se encontró una identidad autenticada");
    }

    const soloSesion = this.reflector.getAllAndOverride<boolean>(SOLO_SESION_KEY, destinos);

    // Obtener el permiso declarado en el endpoint.
    // Un permiso explícito prevalece sobre una excepción de sesión heredada.
    if (soloSesion && !permisoRequerido) return true;

    // No permitir que una ruta protegida omita
    // accidentalmente la declaración del permiso.
    if (!permisoRequerido) {
      throw new ForbiddenException(
        "El endpoint no tiene un permiso configurado",
      );
    }

    const ambito = this.reflector.getAllAndOverride<AmbitoRequerido | undefined>(REQUIERE_AMBITO_KEY, destinos);
    const areaRequerida = ambito?.areaId == null ? null : String(ambito.areaId);
    const { permiso, recurso, permisoAlternativo } = permisoRequerido;
    if (await this.tieneCapacidad(usuario, permiso, recurso, areaRequerida)) return true;
    if (permisoAlternativo && await this.tieneCapacidad(usuario, permisoAlternativo, recurso, areaRequerida)) return true;
    throw new ForbiddenException("No tiene permiso para realizar esta operación");
  }

  private async tieneCapacidad(
    usuario: NonNullable<RequestAutenticado["usuario"]>,
    permiso: string,
    recurso: string,
    areaRequerida: string | null,
  ): Promise<boolean> {
    // Obtener la identidad validada por JwtAuthGuard.
    // Consultar la autorización actual en PostgreSQL.
    const resultado: Array<{ autorizado: boolean }> =
      await this.dataSource.query(
        `
        SELECT EXISTS (
          SELECT 1
          FROM new_horizons.rol_permisos_por_recurso rp
          INNER JOIN new_horizons.permisos p
            ON p.id_permisos = rp.id_permisos
          INNER JOIN new_horizons.recursos rec
            ON rec.id_recursos = rp.id_recursos
          WHERE rp.id_rol = $1
            AND p.tipo_permisos = $2
            AND rec.tipo_recursos = $3
        ) AS autorizado
        `,
        [usuario.id_rol, permiso, recurso],
      );

    if (resultado[0]?.autorizado !== true || (areaRequerida !== null && usuario.id_area !== areaRequerida)) {
      const adicionales: Array<{ autorizado: boolean }> = await this.dataSource.query(
        `SELECT EXISTS (
          SELECT 1 FROM new_horizons.usuario_rol_asignacion a
          JOIN new_horizons.rol r ON r.id_rol=a.rol_id
          JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=a.rol_id
          JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
          JOIN new_horizons.recursos rec ON rec.id_recursos=rp.id_recursos
          WHERE a.usuario_id=$1::bigint AND a.revocado_en IS NULL
            AND a.vigente_desde<=CURRENT_TIMESTAMP
            AND (a.vigente_hasta IS NULL OR a.vigente_hasta>CURRENT_TIMESTAMP)
            AND p.tipo_permisos=$2 AND rec.tipo_recursos=$3
            AND a.area_id IS NOT DISTINCT FROM r.id_area
            AND ($4::bigint IS NULL OR a.area_id=$4::bigint)
        ) AS autorizado`,
        [usuario.id_usuario, permiso, recurso, areaRequerida],
      );
      return adicionales[0]?.autorizado === true;
    }

    return true;
  }
}
