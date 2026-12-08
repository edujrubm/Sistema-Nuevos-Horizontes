import { Body, Controller, Param, Post, Req } from "@nestjs/common";
import { IsISO8601, IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from "class-validator";
import { ParseBigIntIdPipe } from "../../common/pipes/parse-bigint-id.pipe";
import { RequierePermiso } from "./decorators/requiere-permiso.decorator";
import { RequestAutenticado } from "./guards/jwt-auth.guard";
import { AsignacionesService } from "./servicios/asignaciones.service";

class MotivoAsignacionDto {
  @IsString() @IsNotEmpty() @MaxLength(500) motivo!: string;
}
class CrearAsignacionDto extends MotivoAsignacionDto {
  @IsString() @Matches(/^[1-9]\d{0,18}$/) rolId!: string;
  @IsOptional() @IsString() @Matches(/^[1-9]\d{0,18}$/) areaId?: string;
  @IsOptional() @IsISO8601({ strict: true }) vigenteHasta?: string;
}

@Controller("seguridad")
export class AsignacionesController {
  constructor(private readonly service: AsignacionesService) {}

  @Post("usuarios/:id/asignaciones")
  @RequierePermiso("asignar", "roles_ambitos")
  asignar(@Param("id", ParseBigIntIdPipe) usuarioId: string, @Body() entrada: CrearAsignacionDto, @Req() request: RequestAutenticado) {
    const validar = new ParseBigIntIdPipe();
    return this.service.asignar({ usuarioId, rolId: validar.transform(entrada.rolId), areaId: entrada.areaId ? validar.transform(entrada.areaId) : null, motivo: entrada.motivo, vigenteHasta: entrada.vigenteHasta ? new Date(entrada.vigenteHasta) : null }, request.usuario!.id_usuario);
  }

  @Post("asignaciones/:id/revocar")
  @RequierePermiso("asignar", "roles_ambitos")
  revocar(@Param("id", ParseBigIntIdPipe) id: string, @Body() entrada: MotivoAsignacionDto, @Req() request: RequestAutenticado) {
    return this.service.revocar(id, request.usuario!.id_usuario, entrada.motivo);
  }
}
