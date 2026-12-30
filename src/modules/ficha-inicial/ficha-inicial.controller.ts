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
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiInternalServerErrorResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";

import { ParseBigIntIdPipe } from "../../common/pipes/parse-bigint-id.pipe";
import { ErrorApiDto } from "../../common/errors/error-api.dto";

import { ActualizarPaginaDto } from "./dto/actualizar-pagina.dto";
import { ConfirmarFichaDto } from "./dto/confirmar-ficha.dto";
import { DescartarFichaDto } from "./dto/descartar-ficha.dto";
import { ListarFichasDto } from "./dto/listar-fichas.dto";
import { IniciarFichaInicialDto } from "./dto/iniciar-ficha-inicial.dto";
import { FichaInicialService } from "./ficha-inicial.service";
import { RequestAutenticado } from "../seguridad/guards/jwt-auth.guard";

import { SoloSesion } from "../seguridad/decorators/solo-sesion.decorator";
import { RequierePermiso } from "../seguridad/decorators/requiere-permiso.decorator";

const EJEMPLO_ALTA = {
  nombre: "Persona sintética de admisión",
  fechaNacimiento: "1990-02-15",
  fechaEntrevista: "2026-10-08",
  nacionalidadPaisId: "1",
  paisOrigenId: "1",
  departamentoOrigenId: "22",
  municipioOrigenId: "113",
  lugar: "Sede de pruebas",
};

@Controller("v1")
@ApiTags("Ficha inicial")
export class FichaInicialController {
  constructor(private readonly service: FichaInicialService) {}

  @Post("fichas-iniciales")
  @RequierePermiso("crear", "ficha_inicial")
  @ApiOperation({
    summary:
      "Inicia una ficha: crea beneficiaria, expediente y borrador en una sola transacción",
    description: "Envía fechas en formato AAAA-MM-DD. Consulta los identificadores vigentes en /api/v1/catalogos. Para un origen en Guatemala envía país, departamento y municipio. Para un origen extranjero envía solo el país. Omite tipoAcompananteId, que corresponde al contrato retirado.",
  })
  @ApiBody({
    type: IniciarFichaInicialDto,
    examples: {
      sinDocumento: {
        summary: "Alta sintética sin documento",
        value: { ...EJEMPLO_ALTA, tipoDocumento: "SIN_DOCUMENTO" },
      },
      dpiFicticio: {
        summary: "Alta sintética con DPI/CUI",
        value: { ...EJEMPLO_ALTA, tipoDocumento: "DPI_CUI", cui: "0000000099001", paisCuiId: "1" },
      },
    },
  })
  @ApiBadRequestResponse({
    description: "Datos obligatorios, formato o geografía incompletos",
    type: ErrorApiDto,
  })
  @ApiConflictResponse({
    description: "Registro duplicado o relación de catálogo incompatible",
    type: ErrorApiDto,
  })
  @ApiInternalServerErrorResponse({
    description: "Fallo inesperado normalizado sin detalles internos",
    type: ErrorApiDto,
  })
  iniciar(@Body() entrada: IniciarFichaInicialDto, @Req() request: RequestAutenticado) {
    return this.service.iniciar(entrada, request.usuario!.id_usuario);
  }

  @Get("fichas-iniciales")
  @RequierePermiso("crear", "ficha_inicial")
  @ApiOperation({
    summary: "Lista los borradores propios y las fichas iniciales firmadas por la cuenta autenticada",
  })
  listar(@Query() filtro: ListarFichasDto, @Req() request: RequestAutenticado) {
    return this.service.listar(filtro, request.usuario!.id_usuario);
  }

  @Get("fichas-iniciales/:id")
  @RequierePermiso("crear", "ficha_inicial")
  @ApiOperation({ summary: "Consulta cabecera y secciones de una ficha" })
  consultar(@Param("id", ParseBigIntIdPipe) id: string, @Req() request: RequestAutenticado) {
    return this.service.consultar(id, request.usuario!.id_usuario);
  }

  @Get("beneficiarias/:id/ficha-inicial/resumen")
  @RequierePermiso("crear", "ficha_inicial")
  @ApiOperation({ summary: "Consulta el resumen de la Ficha Inicial propia del expediente" })
  consultarResumenPorBeneficiaria(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.consultarResumenPorBeneficiaria(id, request.usuario!.id_usuario);
  }

  @Get("beneficiarias/:id/ficha-inicial/narrativas")
  @SoloSesion()
  consultarNarrativas(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.consultarNarrativas(id, request.usuario!.id_usuario);
  }

  @Patch("fichas-iniciales/:id/paginas/:pagina")
  @RequierePermiso("crear", "ficha_inicial")
  @ApiOperation({
    summary: "Guarda una de las 8 páginas visibles de la ficha en borrador",
  })
  @ApiParam({
    name: "pagina",
    description:
      "identificacion, residencia, datos-salud, familia, violencia, riesgo, referencias o entrevista-cierre",
  })
  pagina(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Param("pagina") pagina: string,
    @Body() entrada: ActualizarPaginaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.guardarPagina(id, pagina, entrada, request.usuario!.id_usuario);
  }

  @Post("fichas-iniciales/:id/confirmar")
  @RequierePermiso("confirmar", "ficha_inicial")
  @ApiOperation({ summary: "Confirma atómicamente una ficha completa" })
  confirmar(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: ConfirmarFichaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.confirmar(id, entrada, request.usuario!.id_usuario);
  }

  @Post("fichas-iniciales/:id/descartar")
  @SoloSesion()
  @ApiOperation({
    summary: "Descarta el borrador inicial y sus datos propios conforme a D-16",
  })
  descartar(
    @Param("id", ParseBigIntIdPipe) id: string,
    @Body() entrada: DescartarFichaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.service.descartar(id, entrada, request.usuario!.id_usuario);
  }
}
