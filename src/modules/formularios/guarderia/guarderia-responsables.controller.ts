import {
  Body,
  Controller,
  UseGuards,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { ParseBigIntIdPipe } from "../../../common/pipes/parse-bigint-id.pipe";
import { ListaDto } from "../../../common/dto/pagina.dto";
import { GuardarResponsableGuarderiaDto } from "./dto/responsable-guarderia.dto";
import { GuarderiaResponsablesService } from "./guarderia-responsables.service";

import { SoloSesion } from "../../seguridad/decorators/solo-sesion.decorator";
import { JwtAuthGuard, RequestAutenticado } from "../../seguridad/guards/jwt-auth.guard";

@Controller(
  "v1/guarderia/beneficiarias/:beneficiariaId/fichas/:formularioId/responsables",
)
@UseGuards(JwtAuthGuard)
export class GuarderiaResponsablesController {
  constructor(private readonly service: GuarderiaResponsablesService) {}
  @Get()
  @SoloSesion()
  listar(
    @Param("beneficiariaId", ParseBigIntIdPipe) beneficiaria: string,
    @Param("formularioId", ParseBigIntIdPipe) ficha: string,
    @Query() filtro: ListaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.listar(beneficiaria, ficha, filtro, request.usuario!);
  }
  @Post()
  @SoloSesion()
  crear(
    @Param("beneficiariaId", ParseBigIntIdPipe) beneficiaria: string,
    @Param("formularioId", ParseBigIntIdPipe) ficha: string,
    @Body() dto: GuardarResponsableGuarderiaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.guardar(beneficiaria, ficha, dto, request.usuario!);
  }
  @Patch(":responsableId")
  @SoloSesion()
  editar(
    @Param("beneficiariaId", ParseBigIntIdPipe) beneficiaria: string,
    @Param("formularioId", ParseBigIntIdPipe) ficha: string,
    @Param("responsableId", ParseBigIntIdPipe) responsable: string,
    @Body() dto: GuardarResponsableGuarderiaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.guardar(beneficiaria, ficha, dto, request.usuario!, responsable);
  }
}
