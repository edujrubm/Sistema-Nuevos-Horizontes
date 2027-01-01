import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

import { ListaDto } from "../../../common/dto/pagina.dto";
import { ParseBigIntIdPipe } from "../../../common/pipes/parse-bigint-id.pipe";
import { ActualizarFormularioDto } from "./dto/actualizar-formulario.dto";
import { ConfirmarFormularioDto, MotivoCorreccionDto } from "./dto/confirmar-formulario.dto";
import { CrearFormularioDto } from "./dto/crear-formulario.dto";
import { DescartarFormularioDto } from "./dto/descartar-formulario.dto";
import { ListarFormulariosDto } from "./dto/listar-formularios.dto";
import { RequierePermiso } from "../../seguridad/decorators/requiere-permiso.decorator";
import { SoloSesion } from "../../seguridad/decorators/solo-sesion.decorator";
import { RequestAutenticado } from "../../seguridad/guards/jwt-auth.guard";
import { FormularioSharedService } from "./formulario-shared.service";

@Controller("v1")
@ApiTags("Formularios de área")
export class FormularioSharedController {
  constructor(private readonly service: FormularioSharedService) {}

  @Get("beneficiarias/:id/formularios-area")
  @SoloSesion()
  @ApiOperation({
    summary: "Consulta formularios por beneficiaria, área y tipo",
  })
  listar(
    @Param("id", ParseBigIntIdPipe) beneficiariaId: string,
    @Query() filtro: ListarFormulariosDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.listar(beneficiariaId, filtro, request.usuario!.id_usuario);
  }

  @Post("beneficiarias/:id/formularios-area")
  @SoloSesion()
  @ApiOperation({ summary: "Crea una cabecera y su detalle tipado" })
  crear(
    @Param("id", ParseBigIntIdPipe) beneficiariaId: string,
    @Body() entrada: CrearFormularioDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.crear(beneficiariaId, entrada, request.usuario!.id_usuario);
  }

  @Get("formularios-area/borradores")
  @SoloSesion()
  borradores(@Query() filtro: ListaDto, @Req() request: RequestAutenticado) {
    return this.service.listarBorradoresPropios(request.usuario!.id_usuario, filtro.pagina, filtro.limite);
  }

  @Get("formularios-area/:id/solicitudes-correccion")
  @SoloSesion()
  consultarCorreccion(@Param("id", ParseBigIntIdPipe) id: string, @Req() request: RequestAutenticado) {
    return this.service.consultarCorreccion(id, request.usuario!.id_usuario);
  }

  @Get("formularios-area/:id")
  @SoloSesion()
  @ApiOperation({ summary: "Consulta un formulario de área" })
  consultar(@Param("id", ParseBigIntIdPipe) id: string, @Req() request: RequestAutenticado) {
    return this.service.consultar(id, request.usuario!.id_usuario);
  }

  @Patch("formularios-area/:id")
  @SoloSesion()
  @ApiOperation({ summary: "Actualiza un borrador con control de versión" })
  actualizar(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: ActualizarFormularioDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.actualizar(id, entrada, request.usuario!.id_usuario);
  }

  @Post("formularios-area/:id/confirmar")
  @SoloSesion()
  @ApiOperation({ summary: "Confirma un formulario de área" })
  confirmar(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: ConfirmarFormularioDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.confirmar(id, entrada, request.usuario!.id_usuario);
  }

  @Post("formularios-area/:id/descartar")
  @SoloSesion()
  @ApiOperation({ summary: "Descarta lógicamente un formulario en borrador" })
  descartar(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: DescartarFormularioDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.descartar(id, entrada, request.usuario!.id_usuario);
  }

  @Post("formularios-area/:id/solicitudes-correccion")
  @RequierePermiso("solicitar_correccion", "correcciones")
  solicitarCorreccion(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() dto: MotivoCorreccionDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.solicitarCorreccion(id, dto.motivo, request.usuario!.id_usuario);
  }

  @Post("correcciones/:id/aprobar")
  @RequierePermiso("aprobar", "correcciones")
  aprobarCorreccion(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() dto: MotivoCorreccionDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.resolverCorreccion(id, "aprobar", dto.motivo, request.usuario!.id_usuario);
  }

  @Post("correcciones/:id/revocar")
  @RequierePermiso("revocar", "correcciones")
  revocarCorreccion(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() dto: MotivoCorreccionDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.resolverCorreccion(id, "revocar", dto.motivo, request.usuario!.id_usuario);
  }

  @Get("tipos-formulario")
  @SoloSesion()
  @ApiOperation({ summary: "Lista tipos válidos, áreas y variantes" })
  tipos(@Req() request: RequestAutenticado) {
    return this.service.tipos(request.usuario!.id_usuario);
  }
}
