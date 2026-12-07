import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BeneficiariasModule } from "../beneficiarias/beneficiarias.module";

import { FichaInicialEntity } from "./entities/ficha-inicial.entity";
import { FichaSeccionEntity } from "./entities/ficha-seccion.entity";
import { FichaInicialController } from "./ficha-inicial.controller";
import { FichaInicialService } from "./ficha-inicial.service";
import { FichaInicialRepository } from "./repositories/ficha-inicial.repository";
import { BorradoresFichaExpiradosService } from "./borradores-ficha-expirados.service";
import { BorradoresFichaExpiradosRepository } from "./repositories/borradores-ficha-expirados.repository";
import { SeguridadModule } from "../seguridad/seguridad.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([FichaInicialEntity, FichaSeccionEntity]),
    BeneficiariasModule,
    SeguridadModule,
  ],
  controllers: [FichaInicialController],
  providers: [
    FichaInicialService,
    FichaInicialRepository,
    BorradoresFichaExpiradosService,
    BorradoresFichaExpiradosRepository,
  ],
})
export class FichaInicialModule {}
