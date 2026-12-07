import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
  Param,
  Patch,
} from "@nestjs/common";
import { ParseBigIntIdPipe } from "../../common/pipes/parse-bigint-id.pipe";

import { SeguridadService } from "./seguridad.service";
import { LoginDto } from "./dto/login.dto";
import { CrearUsuarioDto } from "./dto/crear-usuario.dto";
import { JwtAuthGuard, RequestAutenticado } from "./guards/jwt-auth.guard";

import { PermisosGuard } from "./guards/permisos.guard";
import { RequierePermiso } from "./decorators/requiere-permiso.decorator";
import { CambiarContrasenaDto } from "./dto/cambiar-contrasena.dto";
import {
  AsignarExpedienteDto,
  AsignarRolDto,
  RestablecerContrasenaDto,
  RevocarAsignacionDto,
} from "./dto/asignacion-acceso.dto";

import { PermitirCambioContrasenaPendiente } from "./decorators/permitir-cambio-contrasena-pendiente.decorator";
import { Publico } from "./decorators/publico.decorator";

@Controller("seguridad")
export class SeguridadController {
  constructor(private readonly seguridadService: SeguridadService) {}

  // Inicio de sesión: no requiere JWT.
  @Post("login")
  @Publico()
  @HttpCode(HttpStatus.OK)
  async login(@Body() datos: LoginDto) {
    return this.seguridadService.login(datos);
  }

  // Endpoint protegido para verificar el JWT.
  @Get("perfil")
  @UseGuards(JwtAuthGuard)
  @PermitirCambioContrasenaPendiente()
  obtenerPerfil(@Req() request: RequestAutenticado) {
    return this.seguridadService.perfil(request.usuario!);
  }

  // Cerrar únicamente la sesión actual.
  @Post("logout")
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @PermitirCambioContrasenaPendiente()
  async logout(@Req() request: RequestAutenticado) {
    const usuario = request.usuario!;

    return this.seguridadService.logout(usuario.id_usuario, usuario.id_sesion);
  }

  // Desactivar un usuario y revocar todas sus sesiones.
  @Patch("usuarios/:id/desactivar")
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PermisosGuard)
  @RequierePermiso("inhabilitar", "usuarios")
  async desactivarUsuario(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Req() request: RequestAutenticado,
  ) {
    return this.seguridadService.desactivarUsuario(
      id,
      request.usuario!.id_usuario,
    );
  }

  // Reactivar una cuenta desactivada administrativamente.
  @Patch("usuarios/:id/reactivar")
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, PermisosGuard)
  @RequierePermiso("habilitar", "usuarios")
  async reactivarUsuario(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Req() request: RequestAutenticado,
  ) {
    return this.seguridadService.reactivarUsuario(
      id,
      request.usuario!.id_usuario,
    );
  }

  @Post("usuarios")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, PermisosGuard)
  @RequierePermiso("crear", "usuarios")
  async crearUsuario(
    @Body() datos: CrearUsuarioDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.seguridadService.crearUsuario(
      datos,
      request.usuario!.id_usuario,
    );
  }

  @Get("roles")
  @UseGuards(JwtAuthGuard, PermisosGuard)
  @RequierePermiso("administrar", "roles_asignaciones")
  listarRoles() {
    return this.seguridadService.catalogoRoles();
  }

  @Get("usuarios/:id/asignaciones")
  @UseGuards(JwtAuthGuard, PermisosGuard)
  @RequierePermiso("administrar", "roles_asignaciones")
  listarAsignaciones(@Param("id", ParseBigIntIdPipe) usuarioId: string) {
    return this.seguridadService.asignacionesUsuario(usuarioId);
  }

  @Post("usuarios/:id/asignaciones")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, PermisosGuard)
  @RequierePermiso("asignar", "roles_asignaciones")
  asignarRol(
    @Param("id", ParseBigIntIdPipe) usuarioId: string,
    @Body() entrada: AsignarRolDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.seguridadService.asignarRol(
      usuarioId,
      entrada,
      request.usuario!.id_usuario,
    );
  }

  @Patch("asignaciones/:id/revocar")
  @UseGuards(JwtAuthGuard, PermisosGuard)
  @RequierePermiso("asignar", "roles_asignaciones")
  revocarRol(
    @Param("id", ParseBigIntIdPipe) asignacionId: string,
    @Body() entrada: RevocarAsignacionDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.seguridadService.revocarRol(
      asignacionId,
      request.usuario!.id_usuario,
      entrada.motivo,
    );
  }

  @Post("usuarios/:id/restablecer-contrasena")
  @UseGuards(JwtAuthGuard, PermisosGuard)
  @RequierePermiso("restablecer", "usuarios")
  restablecerContrasena(
    @Param("id", ParseBigIntIdPipe) usuarioId: string,
    @Body() entrada: RestablecerContrasenaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.seguridadService.restablecerContrasena(
      usuarioId,
      request.usuario!.id_usuario,
      entrada,
    );
  }

  @Post("expedientes/:id/asignaciones")
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard, PermisosGuard)
  @RequierePermiso("asignar", "derivacion_area")
  asignarExpediente(
    @Param("id", ParseBigIntIdPipe) expedienteId: string,
    @Body() entrada: AsignarExpedienteDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.seguridadService.asignarExpediente(
      expedienteId,
      entrada,
      request.usuario!.id_usuario,
    );
  }

  // Cambiar la contraseña de la cuenta autenticada.
  @Patch("cambiar-contrasena")
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @PermitirCambioContrasenaPendiente()
  async cambiarContrasena(
    @Body() datos: CambiarContrasenaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.seguridadService.cambiarContrasena(
      request.usuario!.id_usuario,
      datos,
    );
  }
}
