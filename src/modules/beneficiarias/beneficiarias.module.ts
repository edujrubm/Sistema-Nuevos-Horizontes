import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { BeneficiariasController } from "./beneficiarias.controller";
import { BeneficiariasService } from "./beneficiarias.service";
import { BeneficiariaEntity } from "./entities/beneficiaria.entity";
import { ExpedienteEntity } from "./entities/expediente.entity";
import { DocumentoIdentificacionBeneficiariaEntity } from "./entities/documento-identificacion-beneficiaria.entity";
import { BeneficiariasRepository } from "./repositories/beneficiarias.repository";

/** Identidad maestra; no contiene historia clínica ni formularios. */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      BeneficiariaEntity,
      ExpedienteEntity,
      DocumentoIdentificacionBeneficiariaEntity,
    ]),
  ],
  controllers: [BeneficiariasController],
  providers: [BeneficiariasService, BeneficiariasRepository],
  exports: [BeneficiariasService],
})
export class BeneficiariasModule {}
