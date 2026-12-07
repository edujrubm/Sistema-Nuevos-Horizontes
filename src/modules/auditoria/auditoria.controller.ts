import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";

import { ParseBigIntIdPipe } from "../../common/pipes/parse-bigint-id.pipe";
import { RequierePermiso } from "../seguridad/decorators/requiere-permiso.decorator";
import {
  JwtAuthGuard,
  RequestAutenticado,
} from "../seguridad/guards/jwt-auth.guard";
import { PermisosGuard } from "../seguridad/guards/permisos.guard";
import { AuditoriaService } from "./auditoria.service";
import {
  ConsultarAuditoriaDto,
  ConsultarDetalleAuditoriaDto,
} from "./dto/consultar-auditoria.dto";

@Controller("v1/auditoria")
@UseGuards(JwtAuthGuard, PermisosGuard)
@RequierePermiso("consultar", "auditoria")
export class AuditoriaController {
  constructor(private readonly service: AuditoriaService) {}

  @Get()
  listar(@Query() filtro: ConsultarAuditoriaDto) {
    return this.service.listar(filtro);
  }

  @Post(":id/detalle")
  detalle(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: ConsultarDetalleAuditoriaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.detalle(
      id,
      request.usuario!.id_usuario,
      entrada.motivo,
    );
  }
}
