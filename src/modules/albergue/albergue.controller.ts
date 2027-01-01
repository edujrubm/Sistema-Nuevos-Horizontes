import { JwtAuthGuard } from "../seguridad/guards/jwt-auth.guard";
import {
  Body,
  Controller,
  Get,
  Post,
  ValidationPipe,
  UseGuards,
  Param,
  Query,
  Req,
  BadRequestException,
} from "@nestjs/common";

import { RequierePermiso } from "../seguridad/decorators/requiere-permiso.decorator";
import { RequestAutenticado } from "../seguridad/guards/jwt-auth.guard";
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

@UseGuards(JwtAuthGuard)
@Controller("v1/albergue")
export class AlbergueController {
  constructor(private readonly albergueService: AlbergueService) {}

  @Get("estancias")
  @RequierePermiso("gestionar", "estancias_albergue")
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
  async crearEstancia(
    @Body(new ValidationPipe({ whitelist: true, transform: true }))
    dto: CrearEstanciaDto,
  ) {
    return this.albergueService.crearEstancia(dto);
  }
  @Post("estancias/buscar")
  @RequierePermiso("gestionar", "estancias_albergue")
  buscarEstancias(@Body() q: ConsultaEstanciasDto) {
    return this.albergueService.listarEstancias(q.pagina, q.limite, q);
  }

  @Get("estancias/:id")
  @RequierePermiso("gestionar", "estancias_albergue")
  async obtenerEstancia(@Param("id", BigintIdPipe) id: string) {
    return this.albergueService.obtenerEstancia(id);
  }

  @Post("estancias/:id/salidas-temporales")
  @RequierePermiso("gestionar", "movimientos_albergue")
  async registrarSalidaTemporal(
    @Param("id", BigintIdPipe) id: string,
    @Body(new ValidationPipe({ whitelist: true, transform: true }))
    dto: CrearSalidaTemporalDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.albergueService.registrarSalidaTemporal(id, dto, request.usuario!.id_usuario);
  }

  @Post("estancias/:id/retornos")
  @RequierePermiso("gestionar", "movimientos_albergue", "registrar")
  async registrarRetorno(
    @Param("id", BigintIdPipe) id: string,
    @Req() request: RequestAutenticado,
  ) {
    return this.albergueService.registrarRetorno(id, request.usuario!.id_usuario);
  }
  @Post("estancias/:id/egreso")
  @RequierePermiso("confirmar_egreso", "estancias_albergue")
  async registrarEgreso(
    @Param("id", BigintIdPipe) id: string,
    @Body() dto: EgresoDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.albergueService.registrarEgreso(id, dto.motivo.trim(), request.usuario!.id_usuario);
  }

  @Post("estancias/:id/nacimientos")
  async registrarNacimiento(
    @Param("id", BigintIdPipe) id: string,
    @Body(new ValidationPipe({ whitelist: true, transform: true }))
    dto: CrearNacimientoDto,
  ) {
    return this.albergueService.registrarNacimiento(id, dto);
  }
  @Get("resumen")
  @RequierePermiso("gestionar", "estancias_albergue")
  async obtenerResumen() {
    return this.albergueService.obtenerResumen();
  }

  @Get("salidas-temporales/pendientes")
  @RequierePermiso("consultar", "movimientos_albergue")
  async listarSalidasPendientes() {
    return this.albergueService.listarSalidasPendientes();
  }

  @Get("movimientos")
  @RequierePermiso("consultar", "movimientos_albergue")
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
  @Get("estados")
  async listarEstados() {
    return this.albergueService.listarEstados();
  }
  @Get("historial")
  @RequierePermiso("gestionar", "estancias_albergue")
  historial(@Query() q: HistorialAlbergueDto) {
    return this.albergueService.historial(q);
  }
}
