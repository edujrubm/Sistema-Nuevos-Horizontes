import { FormularioSharedService } from "../shared/formulario-shared.service";
import { SoloSesion } from "../../seguridad/decorators/solo-sesion.decorator";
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
import { ParseBigIntIdPipe as BigintIdPipe } from "../../../common/pipes/parse-bigint-id.pipe";
import { RequierePermiso } from "../../seguridad/decorators/requiere-permiso.decorator";
import { RequestAutenticado } from "../../seguridad/guards/jwt-auth.guard";
import { LegalService } from "./legal.service";
import {
  CrearReferenciaDto,
  EditarReferenciaDto,
  RegistrarDerivacionInternaDto,
} from "./dto/referencia-legal.dto";
import { ListaDto } from "../../../common/dto/pagina.dto";
import { TransicionDto } from "../../../common/dto/version.dto";

import { JwtAuthGuard } from "../../seguridad/guards/jwt-auth.guard";

@Controller("v1")
@UseGuards(JwtAuthGuard)
export class LegalController {
  constructor(private readonly legalService: LegalService, private readonly formularios: FormularioSharedService) {}
  @Get("legal/beneficiarias/:id/fichas")
  @SoloSesion()
  legal(
    @Param("id", BigintIdPipe) id: string,
    @Query() q: ListaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.formularios.listarPagina(id, "LEGAL", q.pagina, q.limite, request.usuario!.id_usuario);
  }
  @Get("legal/beneficiarias/:id/referencias")
  @SoloSesion()
  referencias(
    @Param("id", BigintIdPipe) id: string,
    @Query() q: ListaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.formularios.listarPagina(id, "REFERENCIA_LEGAL", q.pagina, q.limite, request.usuario!.id_usuario);
  }
  @Post("legal/beneficiarias/:id/referencias") crearReferencia(
    @Param("id", BigintIdPipe) id: string,
    @Body() dto: CrearReferenciaDto,
  ) {
    return this.legalService.create(id, dto);
  }
  @Get("legal/derivaciones-internas/destinos")
  @RequierePermiso("gestionar", "referencias")
  destinosInternos() {
    return this.legalService.listarDestinosInternos();
  }

  @Post("legal/beneficiarias/:id/derivaciones-internas")
  @RequierePermiso("gestionar", "referencias")
  derivar(
    @Param("id", BigintIdPipe) id: string,
    @Body() dto: RegistrarDerivacionInternaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.legalService.registrarDerivacionInterna(id, dto, request.usuario!.id_usuario);
  }
  @Get("legal/referencias/:id")
  @SoloSesion()
  referencia(
    @Param("id", BigintIdPipe) id: string,
    @Req() request: RequestAutenticado,
  ) {
    return this.formularios.consultarPorTipo(id, "REFERENCIA_LEGAL", request.usuario!.id_usuario);
  }
  @Patch("legal/referencias/:id") editarReferencia(
    @Param("id", BigintIdPipe) id: string,
    @Body() dto: EditarReferenciaDto,
  ) {
    return this.legalService.edit(id, dto);
  }
  @Post("legal/referencias/:id/confirmar") confirmar(
    @Param("id", BigintIdPipe) id: string,
    @Body() dto: TransicionDto,
  ) {
    return this.legalService.confirm(id, dto);
  }
}
