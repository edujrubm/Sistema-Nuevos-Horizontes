import { BuscarGuarderiaDto, ListarHijosGuarderiaDto } from "./dto/busqueda-guarderia.dto";
import { TransicionDto } from "../../../common/dto/version.dto";
import { EditarHijoGuarderiaDto, ResolverEdicionHijoGuarderiaDto } from "./dto/editar-hijo-guarderia.dto";
import { GuardarResponsableGuarderiaDto } from "./dto/responsable-guarderia.dto";
import { DesvincularHijoDto } from "./dto/desvincular-hijo.dto";
import { Body, Controller, Get, Patch, Post, Param, Query, Req, UseGuards } from "@nestjs/common";
import { ParseBigIntIdPipe } from "../../../common/pipes/parse-bigint-id.pipe";
import { CrearNinoDto } from "../../ninos/dto/crear-nino.dto";
import { ListaDto } from "../../../common/dto/pagina.dto";
import { GuarderiaService } from "./guarderia.service";
import { SoloSesion } from "../../seguridad/decorators/solo-sesion.decorator";
import { JwtAuthGuard, RequestAutenticado } from "../../seguridad/guards/jwt-auth.guard";

@Controller("v1")
@UseGuards(JwtAuthGuard)
export class GuarderiaController {
  constructor(private readonly service: GuarderiaService) {}
  @Post("guarderia/buscar")
  @SoloSesion()
  buscar(@Body() filtro: BuscarGuarderiaDto, @Req() request: RequestAutenticado) {
    return this.service.buscar(filtro, request.usuario!.id_usuario);
  }

  @Get("guarderia/beneficiarias/:id/hijos")
  @SoloSesion()
  hijos(@Param("id", ParseBigIntIdPipe) id: string, @Query() filtro: ListarHijosGuarderiaDto, @Req() request: RequestAutenticado) {
    return this.service.listarHijos(id, filtro, request.usuario!.id_usuario);
  }
  @Post("guarderia/beneficiarias/:id/hijos")
  @SoloSesion()
  registrarHijo(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: CrearNinoDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.registrarHijo(id, entrada, request.usuario!.id_usuario);
  }
  @Post("guarderia/beneficiarias/:id/hijos/:ninoId/desvinculacion")
  @SoloSesion()
  desvincular(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Param("ninoId", ParseBigIntIdPipe) ninoId: string,
    @Body() entrada: DesvincularHijoDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.desvincular(id, ninoId, entrada, request.usuario!.id_usuario);
  }

  @Post("guarderia/beneficiarias/:id/hijos/:ninoId/edicion")
  @SoloSesion()
  editarHijo(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Param("ninoId", ParseBigIntIdPipe) ninoId: string,
    @Body() entrada: EditarHijoGuarderiaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.editarHijo(id, ninoId, request.usuario!.id_usuario, entrada);
  }

  @Post("guarderia/beneficiarias/:id/hijos/:ninoId/edicion/resolver")
  @SoloSesion()
  resolverEdicion(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Param("ninoId", ParseBigIntIdPipe) ninoId: string,
    @Body() entrada: ResolverEdicionHijoGuarderiaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.resolverEdicion(id, ninoId, request.usuario!.id_usuario, entrada.accion, entrada.motivo);
  }

  @Get("guarderia/beneficiarias/:id/hijos/:ninoId/responsables")
  @SoloSesion()
  responsables(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Param("ninoId", ParseBigIntIdPipe) ninoId: string,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.listarResponsables(id, ninoId, request.usuario!.id_usuario);
  }

  @Post("guarderia/beneficiarias/:id/hijos/:ninoId/responsables")
  @SoloSesion()
  agregarResponsable(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Param("ninoId", ParseBigIntIdPipe) ninoId: string,
    @Body() entrada: GuardarResponsableGuarderiaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.guardarResponsable(id, ninoId, request.usuario!.id_usuario, entrada);
  }

  @Patch("guarderia/beneficiarias/:id/hijos/:ninoId/responsables/:responsableId")
  @SoloSesion()
  modificarResponsable(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Param("ninoId", ParseBigIntIdPipe) ninoId: string,
    @Param("responsableId", ParseBigIntIdPipe) responsableId: string,
    @Body() entrada: GuardarResponsableGuarderiaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.guardarResponsable(id, ninoId, request.usuario!.id_usuario, entrada, responsableId);
  }

  @Post("guarderia/beneficiarias/:id/hijos/:ninoId/responsables/:responsableId/eliminar")
  @SoloSesion()
  eliminarResponsable(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Param("ninoId", ParseBigIntIdPipe) ninoId: string,
    @Param("responsableId", ParseBigIntIdPipe) responsableId: string,
    @Body() entrada: TransicionDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.quitarResponsable(id, ninoId, request.usuario!.id_usuario, responsableId, entrada.version, entrada.motivo);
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
