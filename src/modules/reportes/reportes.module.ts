import { Module } from "@nestjs/common";
import { SeguridadModule } from "../seguridad/seguridad.module";
import { ReportesController } from "./reportes.controller";
import { ReportesAdministracionGuard } from "./guards/reportes-administracion.guard";
import { ReportesService } from "./reportes.service";
import { ReportesRepository } from "./repositories/reportes.repository";

@Module({
  imports: [SeguridadModule],
  controllers: [ReportesController],
  providers: [ReportesService, ReportesRepository, ReportesAdministracionGuard],
})
export class ReportesModule {}
