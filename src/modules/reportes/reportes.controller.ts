import {
  Body,
  Controller,
  Get,
  ForbiddenException,
  Patch,
  Param,
  ParseEnumPipe,
  Query,
  Req,
  StreamableFile,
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

enum FormatoListado {
  Excel = "excel",
  Pdf = "pdf",
}

@Controller("v1/reportes")
@UseGuards(JwtAuthGuard)
export class ReportesController {
  constructor(private readonly service: ReportesService) {}

  @Get("administracion")
  @RequierePermiso("consultar", "reportes_institucionales")
  consultarAdministracion(@Query() filtro: ConsultarReporteAdministracionDto) {
    return this.service.consultarAdministracion(filtro);
  }

  private exigirAccesoNominal(request: RequestAutenticado) {
    if (request.usuario?.tipo_rol === "directora")
      throw new ForbiddenException("Dirección solo puede consultar datos agregados.");
  }

  @Get("administracion/listados")
  @RequierePermiso("consultar", "reportes_institucionales")
  listarPersonas(@Query() filtro: ListarReportePersonasDto, @Req() request: RequestAutenticado) {
    this.exigirAccesoNominal(request);
    return this.service.listarPersonas(filtro);
  }

  @Get("administracion/listados/exportar/:formato")
  @RequierePermiso("exportar", "reportes_institucionales")
  async exportarPersonas(
    @Query() filtro: ListarReportePersonasDto,
    @Param("formato", new ParseEnumPipe(FormatoListado)) formato: FormatoListado,
    @Req() request: RequestAutenticado,
  ) {
    this.exigirAccesoNominal(request);
    const archivo = await this.service.exportarPersonas(filtro, formato);
    const pdf = formato === FormatoListado.Pdf;
    return new StreamableFile(archivo, {
      type: pdf ? "application/pdf" : "application/xml; charset=utf-8",
      disposition: `attachment; filename="listado-${filtro.tipo.toLowerCase()}-${filtro.anio}.${pdf ? "pdf" : "xml"}"`,
    });
  }

  @Get("administracion/listados/imprimir")
  @RequierePermiso("imprimir", "reportes_institucionales")
  async imprimirPersonas(@Query() filtro: ListarReportePersonasDto, @Req() request: RequestAutenticado) {
    this.exigirAccesoNominal(request);
    const archivo = await this.service.exportarPersonas(filtro, "pdf");
    return new StreamableFile(archivo, {
      type: "application/pdf",
      disposition: "inline",
    });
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
