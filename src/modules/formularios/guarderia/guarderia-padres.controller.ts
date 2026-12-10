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
import {
  CrearPadreGuarderiaDto,
  EditarPadreGuarderiaDto,
} from "./dto/padre-guarderia.dto";
import { GuarderiaPadresService } from "./guarderia-padres.service";
import { RequierePermiso } from "../../seguridad/decorators/requiere-permiso.decorator";
import { JwtAuthGuard, RequestAutenticado } from "../../seguridad/guards/jwt-auth.guard";

@Controller("v1/guarderia/beneficiarias/:beneficiariaId/hijos/:ninoId/padres")
@UseGuards(JwtAuthGuard)
export class GuarderiaPadresController {
  constructor(private readonly service: GuarderiaPadresService) {}
  @Get()
  @RequierePermiso("inscribir", "datos_infantiles")
  listar(
    @Param("beneficiariaId", ParseBigIntIdPipe) beneficiariaId: string,
    @Param("ninoId", ParseBigIntIdPipe) ninoId: string,
    @Query() filtro: ListaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.listar(beneficiariaId, ninoId, filtro, request.usuario!.id_usuario);
  }
  @Post()
  @RequierePermiso("crear", "fichas_guarderia")
  crear(
    @Param("beneficiariaId", ParseBigIntIdPipe) beneficiariaId: string,
    @Param("ninoId", ParseBigIntIdPipe) ninoId: string,
    @Body() dto: CrearPadreGuarderiaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.crear(beneficiariaId, ninoId, dto, request.usuario!.id_usuario);
  }
  @Patch(":padreId")
  @RequierePermiso("editar", "fichas_guarderia")
  editar(
    @Param("beneficiariaId", ParseBigIntIdPipe) beneficiariaId: string,
    @Param("ninoId", ParseBigIntIdPipe) ninoId: string,
    @Param("padreId", ParseBigIntIdPipe) id: string,
    @Body() dto: EditarPadreGuarderiaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.editar(beneficiariaId, ninoId, id, dto, request.usuario!.id_usuario);
  }
}
