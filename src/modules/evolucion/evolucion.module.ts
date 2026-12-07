import { EvolucionService } from "./evolucion.service";
import { Module } from "@nestjs/common";
import { RegistroAreaModule } from "../../common/registros-area/registro-area.module";
import { EvolucionController } from "./evolucion.controller";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ExpedienteEntity } from "../beneficiarias";
import { NinoEntity } from "../ninos/entities/nino.entity";
import {
  AreaFormularioEntity,
  ProfesionalFormularioEntity,
} from "../formularios/shared/entities/formulario-catalogos.entity";
import { EntradaEvolutivaEntity } from "./entities/entrada-evolutiva.entity";
import { TipoAccionEvolutivaEntity } from "./entities/tipo-accion-evolutiva.entity";
import { EvolucionRepository } from "./evolucion.repository";
import { SeguridadModule } from "../seguridad/seguridad.module";
@Module({
  imports: [
    RegistroAreaModule,
    SeguridadModule,
    TypeOrmModule.forFeature([
      EntradaEvolutivaEntity,
      TipoAccionEvolutivaEntity,
      ExpedienteEntity,
      NinoEntity,
      AreaFormularioEntity,
      ProfesionalFormularioEntity,
    ]),
  ],
  providers: [EvolucionService, EvolucionRepository],
  controllers: [EvolucionController],
})
export class EvolucionModule {}
