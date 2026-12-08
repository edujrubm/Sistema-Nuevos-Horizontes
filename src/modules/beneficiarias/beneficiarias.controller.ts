import { JwtAuthGuard } from "../seguridad/guards/jwt-auth.guard";
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

import { ParseBigIntIdPipe } from "../../common/pipes/parse-bigint-id.pipe";

import { BeneficiariasService } from "./beneficiarias.service";
import { RequestAutenticado } from "../seguridad/guards/jwt-auth.guard";
import { ActualizarBeneficiariaDto } from "./dto/actualizar-beneficiaria.dto";
import { BuscarCoincidenciasDto } from "./dto/buscar-coincidencias.dto";
import { CambiarEstadoDto } from "./dto/cambiar-estado.dto";
import { ListarBeneficiariasDto } from "./dto/listar-beneficiarias.dto";
import { RequierePermiso } from "../seguridad/decorators/requiere-permiso.decorator";

@UseGuards(JwtAuthGuard)
@Controller("v1/beneficiarias")
@ApiTags("Beneficiarias")
export class BeneficiariasController {
  constructor(private readonly service: BeneficiariasService) {}

  @Get()
  @RequierePermiso("consultar", "perfil_compartido")
  @ApiOperation({
    summary: "Lista y filtra beneficiarias con paginación por cursor",
  })
  listar(@Query() filtros: ListarBeneficiariasDto) {
    return this.service.listar(filtros);
  }

  @Post("buscar-coincidencias")
  @RequierePermiso("consultar", "perfil_compartido")
  @ApiOperation({
    summary: "Busca posibles coincidencias sin incluir el CUI en la URL",
  })
  buscarCoincidencias(@Body() filtros: BuscarCoincidenciasDto) {
    return this.service.buscarCoincidencias(filtros);
  }

  @Get(":id")
  @RequierePermiso("consultar", "perfil_compartido")
  @ApiOperation({ summary: "Consulta el perfil general de una beneficiaria" })
  consultar(@Param("id", ParseBigIntIdPipe) id: string) {
    return this.service.consultar(id);
  }

  @Patch(":id")
  @ApiOperation({
    summary: "Actualiza el perfil con control optimista de versión",
  })
  actualizar(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: ActualizarBeneficiariaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.actualizar(id, entrada, request.usuario!.id_usuario);
  }

  @Post(":id/inactivar")
  @RequierePermiso("inactivar", "expedientes")
  @ApiOperation({ summary: "Inactiva el expediente sin borrar información" })
  inactivar(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: CambiarEstadoDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.cambiarEstado(id, false, entrada, request.usuario!.id_usuario);
  }

  @Post(":id/reactivar")
  @RequierePermiso("restaurar", "expedientes")
  @ApiOperation({ summary: "Reactiva el expediente y conserva el historial" })
  reactivar(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: CambiarEstadoDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.cambiarEstado(id, true, entrada, request.usuario!.id_usuario);
  }

  @Get(":id/historial")
  @ApiOperation({
    summary:
      "Consulta el historial auditado de la beneficiaria y su expediente",
  })
  historial(@Param("id", ParseBigIntIdPipe) id: string) {
    return this.service.historial(id);
  }
}
