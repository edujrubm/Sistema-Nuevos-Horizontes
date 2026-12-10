import { FormularioSharedService } from "../shared/formulario-shared.service";
import { SoloSesion } from "../../seguridad/decorators/solo-sesion.decorator";
import { JwtAuthGuard, RequestAutenticado } from "../../seguridad/guards/jwt-auth.guard";
import { Controller, Get, Param, Query, Req, UseGuards } from "@nestjs/common";
import { ParseBigIntIdPipe as BigintIdPipe } from "../../../common/pipes/parse-bigint-id.pipe";
import { ListaDto } from "../../../common/dto/pagina.dto";
import { SocialService } from "./social.service";

@UseGuards(JwtAuthGuard)
@Controller("v1")
export class SocialController {
  constructor(
    private readonly socialService: SocialService,
    private readonly formularios: FormularioSharedService,
  ) {}
  @Get("trabajo-social/beneficiarias/:id/resumen") resumen(
    @Param("id", BigintIdPipe) id: string,
  ) {
    return this.socialService.consultarResumen(id);
  }
  @Get("trabajo-social/beneficiarias/:id/fichas")
  @SoloSesion()
  social(
    @Param("id", BigintIdPipe) id: string,
    @Query() q: ListaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.formularios.listarPagina(id, "SOCIAL", q.pagina, q.limite, request.usuario!.id_usuario);
  }
}
