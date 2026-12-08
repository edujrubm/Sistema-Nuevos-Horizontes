import { Controller, Get, Param, Query, Req } from "@nestjs/common";
import { ParseBigIntIdPipe } from "../../../common/pipes/parse-bigint-id.pipe";
import { ListaDto } from "../../../common/dto/pagina.dto";
import { GuarderiaService } from "./guarderia.service";
import { RequierePermiso } from "../../seguridad/decorators/requiere-permiso.decorator";
import { RequestAutenticado } from "../../seguridad/guards/jwt-auth.guard";
@Controller("v1")
export class GuarderiaController {
  constructor(private readonly service: GuarderiaService) {}
  @Get("guarderia/beneficiarias/:id/hijos")
  @RequierePermiso("inscribir", "datos_infantiles")
  hijos(@Param("id", ParseBigIntIdPipe) id: string, @Query() filtro: ListaDto, @Req() request: RequestAutenticado) {
    return this.service.listarHijos(id, filtro, request.usuario!.id_usuario);
  }
  @Get("guarderia/hijos/:id/fichas")
  fichas(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Query() filtro: ListaDto,
  ) {
    return this.service.listarFichas(id, filtro);
  }
}
