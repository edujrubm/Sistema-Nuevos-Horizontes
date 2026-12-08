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
import { ReportesService } from "./reportes.service";
import { RequierePermiso } from "../seguridad/decorators/requiere-permiso.decorator";

@Controller("v1/reportes")
@UseGuards(JwtAuthGuard)
export class ReportesController {
  constructor(private readonly service: ReportesService) {}

  @Get("administracion")
  @RequierePermiso("consultar", "reportes_institucionales")
  consultarAdministracion(@Query() filtro: ConsultarReporteAdministracionDto) {
    return this.service.consultarAdministracion(filtro);
  }

  @Get("administracion/listados")
  @RequierePermiso("consultar", "reportes_institucionales")
  listarPersonas(@Query() filtro: ListarReportePersonasDto) {
    return this.service.listarPersonas(filtro);
  }

  @Get("valores-otros")
  @RequierePermiso("gestionar", "categorias_aprobadas")
  listar() {
    return this.service.listarValoresOtros();
  }

  @Patch("valores-otros/etiqueta")
  @RequierePermiso("gestionar", "categorias_aprobadas")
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
