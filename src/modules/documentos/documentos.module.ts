import { AreaFormularioEntity } from "../formularios/shared/entities/formulario-catalogos.entity";
import { FormularioAreaEntity } from "../formularios/shared/entities/formulario-area.entity";
import { TipoFormularioEntity } from "../formularios/shared/entities/tipo-formulario.entity";
import { TypeOrmModule } from "@nestjs/typeorm";
import { DocumentoArea } from "./entities/documento-area.entity";
import { DocumentosRepository } from "./repositories/documentos.repository";
import { CargaPdfRepository } from "./repositories/carga-pdf.repository";
import { DocumentosService } from "./documentos.service";
import { Module } from "@nestjs/common";
import { RegistroAreaModule } from "../../common/registros-area/registro-area.module";
import { DocumentosController } from "./documentos.controller";
import { SeguridadModule } from "../seguridad/seguridad.module";
import { CargaPdfService } from "./carga-pdf.service";
import { DescargaAutorizacionRepository } from "./repositories/descarga-autorizacion.repository";

@Module({
  imports: [
    RegistroAreaModule,
    SeguridadModule,
    TypeOrmModule.forFeature([DocumentoArea, AreaFormularioEntity, TipoFormularioEntity, FormularioAreaEntity]),
  ],
  controllers: [DocumentosController],
  providers: [
    DescargaAutorizacionRepository,
    CargaPdfService,
    DocumentosService,
    DocumentosRepository,
    CargaPdfRepository,
  ],
})
export class DocumentosModule {}
