import { EvolucionService } from "./evolucion.service";
import { Module } from "@nestjs/common";
import { RegistroAreaModule } from "../../common/registros-area/registro-area.module";
import { SeguridadModule } from "../seguridad/seguridad.module";
import { EvolucionController } from "./evolucion.controller";
@Module({
  imports: [RegistroAreaModule, SeguridadModule],
  providers: [EvolucionService],
  controllers: [EvolucionController],
})
export class EvolucionModule {}
