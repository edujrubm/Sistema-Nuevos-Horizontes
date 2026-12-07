import { Module } from "@nestjs/common";

import { SeguridadModule } from "../seguridad/seguridad.module";
import { AuditoriaController } from "./auditoria.controller";
import { AuditoriaService } from "./auditoria.service";
import { AuditoriaRepository } from "./repositories/auditoria.repository";

/** Consulta de auditoría; no concede edición de historial. */
@Module({
  imports: [SeguridadModule],
  controllers: [AuditoriaController],
  providers: [AuditoriaService, AuditoriaRepository],
})
export class AuditoriaModule {}
