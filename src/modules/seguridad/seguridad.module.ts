import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { JwtModule } from "@nestjs/jwt";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";

import { Usuario } from "./entities/usuario.entity";
import { Empleado } from "./entities/empleado.entity";
import { Rol } from "./entities/rol.entity";
import { SeguridadService } from "./seguridad.service";
import { SeguridadController } from "./seguridad.controller";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { PermisosGuard } from "./guards/permisos.guard";
import { AmbitoGuard } from "./guards/ambito.guard";
import { BeneficiariaAmbitoGuard } from "./guards/beneficiaria-ambito.guard";
import { AutorizacionRepository } from "./repositories/autorizacion.repository";
import { SesionesRepository } from "./repositories/sesiones.repository";
import { UsuariosSeguridadRepository } from "./repositories/usuarios-seguridad.repository";
import { MatrizAccesoRepository } from "./repositories/matriz-acceso.repository";

@Module({
  imports: [
    TypeOrmModule.forFeature([Usuario, Empleado, Rol]),

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>("JWT_SECRET"),
        signOptions: {
          expiresIn: "15m",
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
    AutorizacionRepository,
    SesionesRepository,
    UsuariosSeguridadRepository,
    MatrizAccesoRepository,
  ],
  controllers: [SeguridadController],
  providers: [
    SeguridadService,
    JwtAuthGuard,
    PermisosGuard,
    AmbitoGuard,
    BeneficiariaAmbitoGuard,
    AutorizacionRepository,
    SesionesRepository,
    UsuariosSeguridadRepository,
    MatrizAccesoRepository,
    { provide: APP_GUARD, useExisting: JwtAuthGuard },
  ],
})
export class SeguridadModule {}
