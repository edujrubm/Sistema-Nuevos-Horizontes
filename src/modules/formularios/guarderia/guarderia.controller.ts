import { Controller, Get, Param, Query, Req, UseGuards } from "@nestjs/common";
import { ParseBigIntIdPipe } from "../../../common/pipes/parse-bigint-id.pipe";
import { ListaDto } from "../../../common/dto/pagina.dto";
import { GuarderiaService } from "./guarderia.service";
import { SoloSesion } from "../../seguridad/decorators/solo-sesion.decorator";
import { JwtAuthGuard, RequestAutenticado } from "../../seguridad/guards/jwt-auth.guard";

@Controller("v1")
@UseGuards(JwtAuthGuard)
export class GuarderiaController {
  constructor(private readonly service: GuarderiaService) {}
  @Get("guarderia/beneficiarias/:id/hijos")
  @SoloSesion()
  hijos(@Param("id", ParseBigIntIdPipe) id: string, @Query() filtro: ListaDto, @Req() request: RequestAutenticado) {
    return this.service.listarHijos(id, filtro, request.usuario!.id_usuario);
  }
  @Get("guarderia/hijos/:id/fichas")
  @SoloSesion()
  fichas(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Query() filtro: ListaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.listarFichas(id, filtro, request.usuario!.id_usuario);
  }
}
