import { SeguridadModule } from "../seguridad/seguridad.module";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BeneficiariasModule } from "../beneficiarias/beneficiarias.module";

import { FichaInicialEntity } from "./entities/ficha-inicial.entity";
import { FichaSeccionEntity } from "./entities/ficha-seccion.entity";
import { FichaInicialController } from "./ficha-inicial.controller";
import { FichaInicialService } from "./ficha-inicial.service";
import { FichaInicialRepository } from "./repositories/ficha-inicial.repository";
import { BorradoresFichaExpiradosService } from "./borradores-ficha-expirados.service";

@Module({
  imports: [
    SeguridadModule,
    TypeOrmModule.forFeature([FichaInicialEntity, FichaSeccionEntity]),
    BeneficiariasModule,
  ],
  controllers: [FichaInicialController],
  providers: [
    FichaInicialService,
    FichaInicialRepository,
    BorradoresFichaExpiradosService,
  ],
})
export class FichaInicialModule {}
