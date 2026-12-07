import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from "@nestjs/common";

import { JwtService } from "@nestjs/jwt";
import { Request } from "express";
import { Reflector } from "@nestjs/core";

import { PERMITIR_CAMBIO_CONTRASENA_PENDIENTE } from "../decorators/permitir-cambio-contrasena-pendiente.decorator";
import { SesionesRepository } from "../repositories/sesiones.repository";
import { UsuariosSeguridadRepository } from "../repositories/usuarios-seguridad.repository";
import {
  AsignacionRolActiva,
  AutorizacionRepository,
} from "../repositories/autorizacion.repository";
import { PUBLICO_KEY } from "../decorators/publico.decorator";

interface JwtPayload {
  sub: string;
  empleado_id: string;
  sid: string;
  iat?: number;
  exp?: number;
}

export interface UsuarioAutenticado {
  id_usuario: string;
  id_empleado: string;
  id_rol: string;
  tipo_rol: string;
  id_area: string | null;
  id_sesion: string;
  asignaciones: AsignacionRolActiva[];
}

export interface RequestAutenticado extends Request {
  usuario?: UsuarioAutenticado;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly usuarios: UsuariosSeguridadRepository,
    private readonly sesiones: SesionesRepository,
    private readonly autorizacion: AutorizacionRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const esPublico = this.reflector.getAllAndOverride<boolean>(PUBLICO_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (esPublico) return true;

    const request = context.switchToHttp().getRequest<RequestAutenticado>();

    const authorization = request.headers.authorization;

    if (!authorization) {
      throw new UnauthorizedException("Token de autenticación requerido");
    }

    const [tipo, token, ...extras] = authorization.split(" ");

    if (tipo !== "Bearer" || !token || extras.length > 0) {
      throw new UnauthorizedException("Formato de autenticación inválido");
    }

    let payload: JwtPayload;

    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        algorithms: ["HS256"],
      });
    } catch {
      throw new UnauthorizedException("Token inválido o expirado");
    }

    if (
      typeof payload.sub !== "string" ||
      !/^\d+$/.test(payload.sub) ||
      typeof payload.empleado_id !== "string" ||
      !/^\d+$/.test(payload.empleado_id) ||
      typeof payload.sid !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        payload.sid,
      )
    ) {
      throw new UnauthorizedException("Token inválido");
    }

    if (!(await this.sesiones.vigente(payload.sid, payload.sub))) {
      throw new UnauthorizedException("La sesión ha expirado o fue revocada");
    }
    // Consultar el estado actual del usuario.
    const usuario = await this.usuarios.usuarioPorId(payload.sub);

    if (!usuario || !usuario.activo) {
      throw new UnauthorizedException("Cuenta inactiva o inexistente");
    }
    // Comprobar si el endpoint permite acceso durante el cambio obligatorio.
    const permiteCambioPendiente = this.reflector.getAllAndOverride<boolean>(
      PERMITIR_CAMBIO_CONTRASENA_PENDIENTE,
      [context.getHandler(), context.getClass()],
    );

    // Bloquear las funcionalidades normales mientras exista una contraseña temporal.
    if (usuario.debe_cambiar_contrasena && !permiteCambioPendiente) {
      throw new ForbiddenException(
        "Debe cambiar su contraseña antes de continuar",
      );
    }

    // Comprobar que el empleado siga vinculado a la cuenta.
    if (usuario.id_empleado !== payload.empleado_id) {
      throw new UnauthorizedException("La sesión ya no es válida");
    }

    const empleado = await this.usuarios.empleadoPorId(usuario.id_empleado);

    if (!empleado) {
      throw new UnauthorizedException("Usuario sin rol válido");
    }

    const asignaciones = await this.autorizacion.asignacionesVigentes(
      usuario.id_usuario,
    );
    const principal =
      asignaciones.find((asignacion) => asignacion.esPrincipal) ??
      asignaciones[0];
    if (!principal) {
      throw new UnauthorizedException("Usuario sin rol válido");
    }

    // Guardar la identidad validada para los endpoints.
    request.usuario = {
      id_usuario: usuario.id_usuario,
      id_empleado: empleado.id_empleado,
      id_rol: principal.rolId,
      tipo_rol: principal.tipoRol,
      id_area: principal.areaId,
      id_sesion: payload.sid,
      asignaciones,
    };

    return true;
  }
}
