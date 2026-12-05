import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";

import { RequestAutenticado } from "./jwt-auth.guard";
import { AutorizacionRepository } from "../repositories/autorizacion.repository";

@Injectable()
export class BeneficiariaAmbitoGuard implements CanActivate {
  constructor(private readonly autorizacion: AutorizacionRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestAutenticado>();

    const usuario = request.usuario;

    if (!usuario) {
      throw new ForbiddenException("No se encontró una identidad autenticada");
    }

    const beneficiariaId = request.params.id;

    if (
      typeof beneficiariaId !== "string" ||
      !/^[1-9]\d*$/.test(beneficiariaId)
    ) {
      throw new ForbiddenException("Identificador de beneficiaria inválido");
    }

    // Acceso institucional de Directora.
    // PermisosGuard debe ejecutarse antes de este Guard.
    if (usuario.tipo_rol === "directora") {
      return true;
    }

    // Los perfiles sin área no obtienen acceso
    // automático a información personal.
    if (!usuario.id_area) {
      throw new ForbiddenException("No tiene un área autorizada");
    }

    if (
      !(await this.autorizacion.tieneAccesoBeneficiaria(
        beneficiariaId,
        usuario.id_empleado,
        usuario.id_area,
      ))
    ) {
      throw new ForbiddenException(
        "No tiene acceso al expediente de esta beneficiaria",
      );
    }

    return true;
  }
}
