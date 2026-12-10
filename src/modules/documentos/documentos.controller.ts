import type { Response } from "express";
import { ApiBody, ApiConsumes, ApiOkResponse, ApiProduces } from "@nestjs/swagger";
import { DocumentosService } from "./documentos.service";
import { TransicionDto } from "../../common/dto/version.dto";
import { LIMITE_PDF_BYTES } from "./limites";
import { DocumentosListaDto } from "./documentos-lista.dto";
import {
  Body,
  Get,
  Query,
  Res,
  Req,
  Controller,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ParseBigIntIdPipe as BigintIdPipe } from "../../common/pipes/parse-bigint-id.pipe";
import { JwtAuthGuard, RequestAutenticado } from "../seguridad/guards/jwt-auth.guard";
import { CargaPdfDto, CargaPdfOpenApiDto } from "./carga-pdf.dto";
import { ArchivoPdf, CargaPdfService } from "./carga-pdf.service";
import { SoloSesion } from "../seguridad/decorators/solo-sesion.decorator";

@UseGuards(JwtAuthGuard)
@Controller("v1")
export class DocumentosController {
  constructor(
    readonly carga: CargaPdfService,
    readonly documentos: DocumentosService,
  ) {}
  @Get("beneficiarias/:id/documentos")
  @SoloSesion()
  listar(
    @Param("id", BigintIdPipe) id: string,
    @Query() q: DocumentosListaDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.documentos.listar(id, q, request.usuario!);
  }
  @Get("beneficiarias/:id/documentos/contexto")
  @SoloSesion()
  contexto(
    @Param("id", BigintIdPipe) id: string,
    @Req() request: RequestAutenticado,
  ) {
    return this.documentos.contexto(id, request.usuario!);
  }
  @Get("documentos/:id")
  @SoloSesion()
  consultar(@Param("id", BigintIdPipe) id: string, @Req() request: RequestAutenticado) {
    return this.documentos.consultarAutenticado(id, request.usuario!);
  }
  @Get("documentos/:id/versiones")
  @SoloSesion()
  versiones(
    @Param("id", BigintIdPipe) id: string,
    @Req() request: RequestAutenticado,
  ) {
    return this.documentos.versionesAutenticadas(id, request.usuario!);
  }
  @Post("documentos/:id/anular")
  @SoloSesion()
  anular(
    @Param("id", BigintIdPipe) id: string,
    @Body() dto: TransicionDto,
    @Req() request: RequestAutenticado,
  ) {
    return this.documentos.anular(id, dto, request.usuario!);
  }
  // El servicio exige capacidad independiente y pertenencia al caso antes de leer bytes.
  @Get("documentos/:id/archivo")
  @SoloSesion()
  @ApiProduces("application/pdf")
  @ApiOkResponse({ schema: { type: "string", format: "binary" } })
  async archivo(
    @Param("id", BigintIdPipe) id: string,
    @Res() res: Response,
    @Req() request: RequestAutenticado,
  ) {
    const bytes = await this.documentos.archivo(id, request.usuario);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="documento-${id}.pdf"`,
    );
    res.setHeader("Cache-Control", "no-store");
    res.send(bytes);
  }
  // Ruta del PDF añadida a nuestro alcance; carga propia sin depender de otro módulo externo.
  @Post("beneficiarias/:id/documentos/cargas")
  @SoloSesion()
  @ApiConsumes("multipart/form-data")
  @ApiBody({ type: CargaPdfOpenApiDto })
  @UseInterceptors(
    FileInterceptor("archivo", {
      limits: {
        fileSize: LIMITE_PDF_BYTES,
        files: 1,
        fields: 8,
        fieldSize: 80000,
        parts: 9,
      },
    }),
  )
  cargar(
    @Param("id", BigintIdPipe) id: string,
    @Body() dto: CargaPdfDto,
    @Req() request: RequestAutenticado,
    @UploadedFile() archivo?: ArchivoPdf,
  ) {
    return this.carga.cargar(id, dto, archivo, request.usuario!);
  }
}
