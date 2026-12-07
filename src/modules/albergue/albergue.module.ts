import { EstanciaNino } from "./entities/estancia-nino.entity";
import { MovimientoNino } from "./entities/movimiento-nino.entity";
import { EventoAlbergue } from "./entities/evento-albergue.entity";
import { Usuario } from "../seguridad/entities/usuario.entity";
import { BeneficiariaEntity, ExpedienteEntity } from "../beneficiarias";
import { NinoEntity } from "../ninos";
import { AlbergueRepository } from "./repositories/albergue.repository";
import { AlbergueConsultasRepository } from "./repositories/albergue-consultas.repository";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { ActivoAlbergue } from "./entities/activo-albergue.entity";
import { AlbergueService } from "./albergue.service";
import { AlbergueController } from "./albergue.controller";
import { MovimientoAlbergue } from "./entities/movimiento-albergue.entity";
import { SeguridadModule } from "../seguridad/seguridad.module";

@Module({
  imports: [
    SeguridadModule,
    TypeOrmModule.forFeature([
      EstanciaNino,
      MovimientoNino,
      EventoAlbergue,
      ActivoAlbergue,
      MovimientoAlbergue,
      Usuario,
      BeneficiariaEntity,
      ExpedienteEntity,
      NinoEntity,
    ]),
  ],
  controllers: [AlbergueController],
  providers: [AlbergueService, AlbergueRepository, AlbergueConsultasRepository],
})
export class AlbergueModule {}
