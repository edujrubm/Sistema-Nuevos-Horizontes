import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";

import { Reflector } from "@nestjs/core";
import { RequestAutenticado } from "./jwt-auth.guard";
import { AutorizacionRepository } from "../repositories/autorizacion.repository";

import {
  PermisoRequerido,
  REQUIERE_PERMISO_KEY,
} from "../decorators/requiere-permiso.decorator";

@Injectable()
export class PermisosGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly autorizacion: AutorizacionRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Obtener el permiso declarado en el endpoint.
    const permisoRequerido = this.reflector.getAllAndOverride<
      PermisoRequerido | undefined
    >(REQUIERE_PERMISO_KEY, [context.getHandler(), context.getClass()]);

    // No permitir que una ruta protegida omita
    // accidentalmente la declaración del permiso.
    if (!permisoRequerido) {
      throw new ForbiddenException(
        "El endpoint no tiene un permiso configurado",
      );
    }

    // Obtener la identidad validada por JwtAuthGuard.
    const request = context.switchToHttp().getRequest<RequestAutenticado>();

    const usuario = request.usuario;

    if (!usuario) {
      throw new ForbiddenException("No se encontró una identidad autenticada");
    }

    // Consultar la autorización actual en PostgreSQL.
    if (
      !(await this.autorizacion.tienePermisoUsuario(
        usuario.id_usuario,
        permisoRequerido.permiso,
        permisoRequerido.recurso,
      ))
    ) {
      throw new ForbiddenException(
        "No tiene permiso para realizar esta operación",
      );
    }

    return true;
  }
}
