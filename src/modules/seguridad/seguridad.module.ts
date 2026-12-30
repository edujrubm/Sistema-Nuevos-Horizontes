import { LimiteSolicitudesPublicasService } from "./servicios/limite-solicitudes-publicas.service";
import { GestionRecuperacionService } from "./servicios/gestion-recuperacion.service";
import { TokenRecuperacionService } from "./servicios/token-recuperacion.service";
import { GestionVerificacionCorreoService } from "./servicios/gestion-verificacion-correo.service";
import { VerificacionCorreoService } from "./servicios/verificacion-correo.service";
import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { UsuarioRolAsignacion } from "./entities/usuario-rol-asignacion.entity";
import { AsignacionesService } from "./servicios/asignaciones.service";
import { AsignacionesController } from "./asignaciones.controller";
import { TypeOrmModule } from "@nestjs/typeorm";
import { JwtModule } from "@nestjs/jwt";
import { ConfigModule, ConfigService } from "@nestjs/config";

import { Usuario } from "./entities/usuario.entity";
import { Empleado } from "./entities/empleado.entity";
import { Rol } from "./entities/rol.entity";
import { SeguridadService } from "./seguridad.service";
import { DURACION_SESION_SEGUNDOS } from "./session-policy";
import { ControlIntentosService } from "./servicios/control-intentos.service";
import { IdentificacionLoginService } from "./servicios/identificacion-login.service";
import { RefreshTokenService } from "./servicios/refresh-token.service";
import { CorreoService } from "./servicios/correo.service";

import { SeguridadController } from "./seguridad.controller";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { PermisosGuard } from "./guards/permisos.guard";
import { AmbitoGuard } from "./guards/ambito.guard";
import { BeneficiariaAmbitoGuard } from "./guards/beneficiaria-ambito.guard";

@Module({
  imports: [
    TypeOrmModule.forFeature([Usuario, Empleado, Rol, UsuarioRolAsignacion]),

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>("JWT_SECRET"),
        signOptions: {
          expiresIn: DURACION_SESION_SEGUNDOS,
          algorithm: "HS256",
        },
      }),
    }),
  ],
  exports: [
    TypeOrmModule,
    JwtModule,
    JwtAuthGuard,
    PermisosGuard,
    AmbitoGuard,
    BeneficiariaAmbitoGuard,
  ],
  controllers: [SeguridadController, AsignacionesController],
  providers: [
    AsignacionesService,
    { provide: APP_GUARD, useExisting: JwtAuthGuard },
    { provide: APP_GUARD, useExisting: PermisosGuard },
    SeguridadService,
    ControlIntentosService,
    IdentificacionLoginService,
    RefreshTokenService,
    CorreoService,
    VerificacionCorreoService,
    TokenRecuperacionService,
    GestionRecuperacionService,
    LimiteSolicitudesPublicasService,
    GestionVerificacionCorreoService,
    JwtAuthGuard,
    PermisosGuard,
    AmbitoGuard,
    BeneficiariaAmbitoGuard,
  ],
})
export class SeguridadModule {}
