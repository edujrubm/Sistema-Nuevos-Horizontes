import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ParseBigIntIdPipe as BigintIdPipe } from "../../common/pipes/parse-bigint-id.pipe";
import { EvolucionService } from "./evolucion.service";
import {
  CorregirEntradaDto,
  CrearEntradaDto,
  EvolucionListaDto,
  ListaDto,
} from "./dto/entrada-evolutiva.dto";
import { PermisosGuard } from "../seguridad/guards/permisos.guard";
import { RequierePermiso } from "../seguridad/decorators/requiere-permiso.decorator";

@Controller("v1")
@UseGuards(PermisosGuard)
export class EvolucionController {
  constructor(readonly service: EvolucionService) {}
  @Get("tipos-acciones-evolutivas")
  @RequierePermiso("consultar", "evolucion_area")
  tiposAccion() {
    return this.service.tiposAccion();
  }
  @RequierePermiso("consultar", "evolucion_area")
  @Get("beneficiarias/:id/hoja-evolutiva")
  evolucion(
    @Param("id", BigintIdPipe) id: string,
    @Query() q: EvolucionListaDto,
  ) {
    return this.service.evolucion(id, q);
  }
  @RequierePermiso("crear", "evolucion_area")
  @Post("beneficiarias/:id/hoja-evolutiva")
  crearEntrada(
    @Param("id", BigintIdPipe) id: string,
    @Body() dto: CrearEntradaDto,
  ) {
    return this.service.crearEntrada(id, dto);
  }
  @RequierePermiso("corregir_autorizado", "evolucion_area")
  @Patch("entradas-evolutivas/:id")
  corregir(
    @Param("id", BigintIdPipe) id: string,
    @Body() dto: CorregirEntradaDto,
  ) {
    return this.service.corregirEntrada(id, dto);
  }
  @RequierePermiso("consultar", "evolucion_area")
  @Get("entradas-evolutivas/:id/revisiones")
  revisiones(@Param("id", BigintIdPipe) id: string, @Query() q: ListaDto) {
    return this.service.revisiones(id, q);
  }
}
