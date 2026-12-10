import { LimiteSolicitudesPublicasService } from "./servicios/limite-solicitudes-publicas.service";
import { RestablecerContrasenaDto } from "./dto/restablecer-contrasena.dto";
import { GestionRecuperacionService } from "./servicios/gestion-recuperacion.service";
import { GestionVerificacionCorreoService } from "./servicios/gestion-verificacion-correo.service";
import type { Request } from "express";
import { ApiBody, ApiTags } from "@nestjs/swagger";
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  HttpException,
  Post,
  Req,
  UseGuards,
  Param,
  Patch,
} from "@nestjs/common";

import { SeguridadService } from "./seguridad.service";
import { Publico } from "./decorators/publico.decorator";
import { SoloSesion } from "./decorators/solo-sesion.decorator";
import { ParseBigIntIdPipe } from "../../common/pipes/parse-bigint-id.pipe";
import { LoginDto } from "./dto/login.dto";
import { CrearUsuarioDto } from "./dto/crear-usuario.dto";
import { JwtAuthGuard, RequestAutenticado } from "./guards/jwt-auth.guard";

import { PermisosGuard } from "./guards/permisos.guard";
import { RequierePermiso } from "./decorators/requiere-permiso.decorator";

import { CambiarContrasenaDto } from "./dto/cambiar-contrasena.dto";
import { AmbitoGuard } from "./guards/ambito.guard";
import { RequiereAmbito } from "./decorators/requiere-ambito.decorator";
import { PermitirCambioContrasenaPendiente } from "./decorators/permitir-cambio-contrasena-pendiente.decorator";

@Controller("seguridad")
@ApiTags("Seguridad")
export class SeguridadController {
  constructor(
    private readonly seguridadService: SeguridadService,
    private readonly gestionVerificacionCorreo: GestionVerificacionCorreoService,
    private readonly gestionRecuperacion: GestionRecuperacionService,
    private readonly limiteSolicitudesPublicas: LimiteSolicitudesPublicasService,
  ) {}

  // Solicitar verificación del correo del usuario autenticado.
  @Post("solicitar-verificacion-correo")
  @SoloSesion()
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @PermitirCambioContrasenaPendiente()
  async solicitarVerificacionCorreo(@Req() request: RequestAutenticado) {
    return this.gestionVerificacionCorreo.solicitarVerificacion(
      request.usuario!.id_usuario,
    );
  }

  // Confirmar el correo mediante un token temporal.
  // No requiere JWT: el token del correo autoriza esta operación.
  @Post("confirmar-verificacion-correo")
  @Publico()
  @HttpCode(HttpStatus.OK)
  @ApiBody({ schema: { type: "object", properties: { token: { type: "string" } } } })
  async confirmarVerificacionCorreo(@Body() datos: { token?: string }) {
    return this.gestionVerificacionCorreo.confirmarVerificacion(datos?.token);
  }

  // Solicitud pública de recuperación de contraseña.
  // La respuesta no revela si el correo está registrado.
  @Post("solicitar-recuperacion")
  @Publico()
  @HttpCode(HttpStatus.OK)
  @ApiBody({
    schema: { type: "object", properties: { correo_electronico: { type: "string", format: "email" } } },
  })
  async solicitarRecuperacion(
    @Body() datos: { correo_electronico?: string },
    @Req() request: Request,
  ) {
    const origen = request.ip;

    if (!origen) {
      throw new HttpException(
        "No fue posible identificar el origen de la solicitud.",
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    const admitido =
      await this.limiteSolicitudesPublicas.reservarSolicitud(origen);

    if (!admitido) {
      throw new HttpException(
        "Ha superado el límite de solicitudes. Intente nuevamente más tarde.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return this.gestionRecuperacion.solicitarRecuperacion(
      datos?.correo_electronico,
    );
  }

  // Restablecer la contraseña mediante un token temporal.
  // No requiere JWT: el token autoriza esta operación.
  @Post("restablecer-contrasena")
  @Publico()
  @HttpCode(HttpStatus.OK)
  async restablecerContrasena(@Body() datos: RestablecerContrasenaDto) {
    return this.gestionRecuperacion.restablecerContrasena(datos);
  }

  // Inicio de sesión: no requiere JWT.
  @Post("login")
  @Publico()
  @HttpCode(HttpStatus.OK)
  async login(@Body() datos: LoginDto, @Req() request: Request) {
    const origen = request.ip;

    if (!origen) {
      throw new Error("No se pudo identificar el origen de la conexión");
    }

    return this.seguridadService.login(datos, origen);
  }

  // Renovar el JWT mediante una credencial independiente.
  // No requiere un JWT de acceso vigente.
  @Post("renovar-token")
  @Publico()
  @HttpCode(HttpStatus.OK)
  @ApiBody({
    schema: {
      type: "object",
      required: ["refresh_token"],
      properties: { refresh_token: { type: "string" } },
    },
  })
  async renovarToken(@Body() datos: { refresh_token?: string }) {
    return this.seguridadService.renovarToken(datos?.refresh_token);
  }

  // Endpoint protegido para verificar el JWT.
  @Get("perfil")
  @SoloSesion()
  @UseGuards(JwtAuthGuard)
  @PermitirCambioContrasenaPendiente()
  obtenerPerfil(@Req() request: RequestAutenticado) {
    return {
      mensaje: "Autenticación correcta",
      usuario: request.usuario,
    };
  }

  // PRUEBA TEMPORAL: permiso administrativo.
  @Get("capacidades")
  @SoloSesion()
  obtenerCapacidades(@Req() request: RequestAutenticado) {
    return this.seguridadService.capacidadesDelRol(request.usuario!.id_rol, request.usuario!.id_usuario);
  }

  // PRUEBA TEMPORAL: permiso administrativo.
  @Get("prueba-admin")
  @UseGuards(JwtAuthGuard, PermisosGuard)
  @RequierePermiso("crear", "usuarios")
  probarAdministrador() {
    return {
      mensaje: "Acceso administrativo autorizado",
    };
  }

  // PRUEBA TEMPORAL: permiso de expediente completo.
  @Get("prueba-expediente")
  @UseGuards(JwtAuthGuard, PermisosGuard)
  @RequierePermiso("consultar", "expediente_completo")
  probarExpediente() {
    return {
      mensaje: "Acceso a expediente autorizado",
    };
  }

  // PRUEBA TEMPORAL: autorización por área y expediente.
  @Get("prueba-ambito/:expedienteId")
  @UseGuards(JwtAuthGuard, PermisosGuard, AmbitoGuard)
  @RequierePermiso("consultar", "seccion_medica")
  @RequiereAmbito(1, "expedienteId")
  probarAmbito(@Param("expedienteId") expedienteId: string) {
    return {
      mensaje: "Acceso al ámbito médico autorizado",
      expediente_id: expedienteId,
    };
  }

  // PRUEBA TEMPORAL: acceso a Psicología.
  @Get("prueba-psicologia/:expedienteId")
  @UseGuards(JwtAuthGuard, PermisosGuard, AmbitoGuard)
  @RequierePermiso("consultar", "seccion_psicologica")
  @RequiereAmbito(3, "expedienteId")
  probarPsicologia(@Param("expedienteId") expedienteId: string) {
    return {
      mensaje: "Acceso al ámbito psicológico autorizado",
      expediente_id: expedienteId,
    };
  }

  // Cerrar únicamente la sesión actual.
  @Post("logout")
  @SoloSesion()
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

  // Cambiar la contraseña de la cuenta autenticada.
  @Patch("cambiar-contrasena")
  @SoloSesion()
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
