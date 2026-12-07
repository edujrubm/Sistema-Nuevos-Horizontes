import {
  Body,
  Controller,
  Get,
  Post,
  ValidationPipe,
  Param,
  Query,
  BadRequestException,
  UseGuards,
} from "@nestjs/common";

import { AlbergueService } from "./albergue.service";
import { CrearEstanciaDto } from "./dto/crear-estancia.dto";
import { CrearSalidaTemporalDto } from "./dto/crear-salida-temporal.dto";
import { ParseBigIntIdPipe as BigintIdPipe } from "../../common/pipes/parse-bigint-id.pipe";
import { CrearNacimientoDto } from "./dto/crear-nacimiento.dto";
import {
  ConsultaEstanciasDto,
  EgresoDto,
  HistorialAlbergueDto,
} from "./dto/operacion.dto";
import { PermisosGuard } from "../seguridad/guards/permisos.guard";
import { RequierePermiso } from "../seguridad/decorators/requiere-permiso.decorator";

@Controller("v1/albergue")
@UseGuards(PermisosGuard)
export class AlbergueController {
  constructor(private readonly albergueService: AlbergueService) {}

  @Get("estancias")
  @RequierePermiso("consultar", "albergue_estancia")
  async listarEstancias(
    @Query() q: ConsultaEstanciasDto,
    @Query("pagina") pagina = "1",
    @Query("limite") limite = "20",
  ) {
    const paginaNumero = Number(pagina);
    const limiteNumero = Number(limite);

    if (
      !Number.isSafeInteger(paginaNumero) ||
      paginaNumero < 1 ||
      !Number.isSafeInteger(limiteNumero) ||
      limiteNumero < 1 ||
      limiteNumero > 100
    ) {
      throw new BadRequestException(
        "La página debe ser positiva y el límite debe estar entre 1 y 100",
      );
    }

    return this.albergueService.listarEstancias(paginaNumero, limiteNumero, q);
  }
  @Post("estancias")
  @RequierePermiso("crear", "albergue_estancia")
  async crearEstancia(
    @Body(new ValidationPipe({ whitelist: true, transform: true }))
    dto: CrearEstanciaDto,
  ) {
    return this.albergueService.crearEstancia(dto);
  }
  @Post("estancias/buscar")
  @RequierePermiso("consultar", "albergue_estancia")
  buscarEstancias(@Body() q: ConsultaEstanciasDto) {
    return this.albergueService.listarEstancias(q.pagina, q.limite, q);
  }

  @Get("estancias/:id")
  @RequierePermiso("consultar", "albergue_estancia")
  async obtenerEstancia(@Param("id", BigintIdPipe) id: string) {
    return this.albergueService.obtenerEstancia(id);
  }

  @Post("estancias/:id/salidas-temporales")
  @RequierePermiso("crear", "albergue_estancia")
  async registrarSalidaTemporal(
    @Param("id", BigintIdPipe) id: string,
    @Body(new ValidationPipe({ whitelist: true, transform: true }))
    dto: CrearSalidaTemporalDto,
  ) {
    return this.albergueService.registrarSalidaTemporal(id, dto);
  }

  @Post("estancias/:id/retornos")
  @RequierePermiso("crear", "albergue_estancia")
  async registrarRetorno(@Param("id", BigintIdPipe) id: string) {
    return this.albergueService.registrarRetorno(id);
  }
  @Post("estancias/:id/egreso")
  @RequierePermiso("confirmar", "albergue_estancia")
  async registrarEgreso(
    @Param("id", BigintIdPipe) id: string,
    @Body() dto: EgresoDto,
  ) {
    return this.albergueService.registrarEgreso(id, dto.motivo.trim());
  }

  @Post("estancias/:id/nacimientos")
  @RequierePermiso("crear", "albergue_estancia")
  async registrarNacimiento(
    @Param("id", BigintIdPipe) id: string,
    @Body(new ValidationPipe({ whitelist: true, transform: true }))
    dto: CrearNacimientoDto,
  ) {
    return this.albergueService.registrarNacimiento(id, dto);
  }
  @Get("resumen")
  @RequierePermiso("consultar", "albergue_estancia")
  async obtenerResumen() {
    return this.albergueService.obtenerResumen();
  }

  @Get("salidas-temporales/pendientes")
  @RequierePermiso("consultar", "albergue_estancia")
  async listarSalidasPendientes() {
    return this.albergueService.listarSalidasPendientes();
  }

  @Get("movimientos")
  @RequierePermiso("consultar", "albergue_estancia")
  async listarMovimientos(
    @Query("pagina") pagina = "1",
    @Query("limite") limite = "20",
  ) {
    const paginaNumero = Number(pagina);
    const limiteNumero = Number(limite);

    if (
      !Number.isSafeInteger(paginaNumero) ||
      paginaNumero < 1 ||
      !Number.isSafeInteger(limiteNumero) ||
      limiteNumero < 1 ||
      limiteNumero > 100
    ) {
      throw new BadRequestException(
        "La página debe ser positiva y el límite debe estar entre 1 y 100",
      );
    }

    return this.albergueService.listarMovimientos(paginaNumero, limiteNumero);
  }
  @RequierePermiso("consultar", "albergue_estancia")
  @Get("historial")
  historial(@Query() q: HistorialAlbergueDto) {
    return this.albergueService.historial(q);
  }
}
