import { SeguridadModule } from "../seguridad/seguridad.module";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { BeneficiariasController } from "./beneficiarias.controller";
import { BeneficiariasService } from "./beneficiarias.service";
import { BeneficiariaEntity } from "./entities/beneficiaria.entity";
import { ExpedienteEntity } from "./entities/expediente.entity";
import { BeneficiariasRepository } from "./repositories/beneficiarias.repository";
import { DocumentoIdentificacionEntity } from "./entities/documento-identificacion.entity";
import { DocumentosIdentificacionRepository } from "./repositories/documentos-identificacion.repository";
import { CategoriaResidencialEntity } from "./entities/categoria-residencial.entity";

/** Identidad maestra; no contiene historia clínica ni formularios. */
@Module({
  imports: [
    SeguridadModule,
    TypeOrmModule.forFeature([
      BeneficiariaEntity,
      ExpedienteEntity,
      DocumentoIdentificacionEntity,
      CategoriaResidencialEntity,
    ]),
  ],
  controllers: [BeneficiariasController],
  providers: [
    BeneficiariasService,
    BeneficiariasRepository,
    DocumentosIdentificacionRepository,
  ],
  exports: [BeneficiariasService],
})
export class BeneficiariasModule {}
