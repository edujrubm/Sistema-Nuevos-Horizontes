import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";

import { RequestAutenticado } from "../../seguridad/guards/jwt-auth.guard";

/**
 * Conserva la restricción vigente del módulo mientras D-02 y D-06 definen la
 * capacidad definitiva. No debe reutilizarse como política general por rol.
 */
@Injectable()
export class ReportesAdministracionGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<RequestAutenticado>();
    if (request.usuario?.tipo_rol !== "administrador_general")
      throw new ForbiddenException(
        "Esta operación requiere el rol Administrador General.",
      );
    return true;
  }
}

