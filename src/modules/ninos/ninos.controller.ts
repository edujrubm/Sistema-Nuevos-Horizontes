import { Body, Controller, Get, Param, Patch, Post, Req } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

import { ParseBigIntIdPipe } from "../../common/pipes/parse-bigint-id.pipe";

import { ActualizarNinoDto } from "./dto/actualizar-nino.dto";
import { CambiarEstadoNinoDto } from "./dto/cambiar-estado-nino.dto";
import { CrearNinoDto } from "./dto/crear-nino.dto";
import { RequierePermiso } from "../seguridad/decorators/requiere-permiso.decorator";
import { RequestAutenticado } from "../seguridad/guards/jwt-auth.guard";
import { NinosService } from "./ninos.service";

@Controller("v1")
@ApiTags("Hijas e hijos")
export class NinosController {
  constructor(private readonly service: NinosService) {}

  @Get("beneficiarias/:id/hijos")
  @RequierePermiso("consultar", "datos_infantiles")
  @ApiOperation({ summary: "Lista las hijas e hijos vinculados al expediente" })
  listar(@Param("id", ParseBigIntIdPipe) id: string, @Req() request: RequestAutenticado) {
    return this.service.listar(id, request.usuario!.id_usuario);
  }

  @Post("beneficiarias/:id/hijos")
  @ApiOperation({ summary: "Registra una hija o hijo en el expediente activo" })
  crear(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: CrearNinoDto,
  ) {
    return this.service.crear(id, entrada);
  }

  @Get("hijos/:id")
  @RequierePermiso("consultar", "datos_infantiles")
  @ApiOperation({ summary: "Consulta una hija o hijo por identificador" })
  consultar(@Param("id", ParseBigIntIdPipe) id: string, @Req() request: RequestAutenticado) {
    return this.service.consultar(id, request.usuario!.id_usuario);
  }

  @Patch("hijos/:id")
  @ApiOperation({ summary: "Actualiza una hija o hijo con control de versión" })
  actualizar(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: ActualizarNinoDto,
  ) {
    return this.service.actualizar(id, entrada);
  }

  @Post("hijos/:id/inactivar")
  @ApiOperation({ summary: "Inactiva el registro sin eliminarlo físicamente" })
  inactivar(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: CambiarEstadoNinoDto,
  ) {
    return this.service.cambiarEstado(id, false, entrada);
  }

  @Post("hijos/:id/reactivar")
  @ApiOperation({ summary: "Reactiva una hija o hijo y conserva su historial" })
  reactivar(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: CambiarEstadoNinoDto,
  ) {
    return this.service.cambiarEstado(id, true, entrada);
  }
}
