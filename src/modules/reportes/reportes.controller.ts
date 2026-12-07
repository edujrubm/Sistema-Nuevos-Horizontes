import {
  Body,
  Controller,
  Get,
  Patch,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";

import {
  JwtAuthGuard,
  RequestAutenticado,
} from "../seguridad/guards/jwt-auth.guard";
import { ActualizarEtiquetaOtroDto } from "./dto/actualizar-etiqueta-otro.dto";
import { ConsultarReporteAdministracionDto } from "./dto/consultar-reporte-administracion.dto";
import { ListarReportePersonasDto } from "./dto/listar-reporte-personas.dto";
import { ReportesAdministracionGuard } from "./guards/reportes-administracion.guard";
import { ReportesService } from "./reportes.service";

@Controller("v1/reportes")
@UseGuards(JwtAuthGuard, ReportesAdministracionGuard)
export class ReportesController {
  constructor(private readonly service: ReportesService) {}

  @Get("administracion")
  consultarAdministracion(@Query() filtro: ConsultarReporteAdministracionDto) {
    return this.service.consultarAdministracion(filtro);
  }

  @Get("administracion/listados")
  listarPersonas(@Query() filtro: ListarReportePersonasDto) {
    return this.service.listarPersonas(filtro);
  }

  @Get("valores-otros")
  listar() {
    return this.service.listarValoresOtros();
  }

  @Patch("valores-otros/etiqueta")
  actualizarEtiqueta(
    @Body() entrada: ActualizarEtiquetaOtroDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.actualizarEtiqueta(
      entrada,
      request.usuario!.id_usuario,
    );
  }
}
