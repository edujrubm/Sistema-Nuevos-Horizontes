import { Transform } from "class-transformer";
import {
  IsBoolean,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
} from "class-validator";
import { IsPgId } from "../../../common/validation/pg-id.validator";

const limpiar = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;

export class AsignarRolDto {
  @Transform(limpiar)
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{2,59}$/)
  rolCodigo!: string;

  @IsOptional()
  @IsString()
  @IsPgId()
  areaId?: string;

  @IsOptional()
  @IsBoolean()
  esPrincipal?: boolean;

  @IsOptional()
  @IsISO8601({ strict: true })
  vigenteHasta?: string;

  @Transform(limpiar)
  @IsString()
  @IsNotEmpty()
  @Length(3, 500)
  motivo!: string;
}

export class RevocarAsignacionDto {
  @Transform(limpiar)
  @IsString()
  @IsNotEmpty()
  @Length(3, 500)
  motivo!: string;
}

export class AsignarExpedienteDto {
  @IsString()
  @IsPgId()
  empleadoId!: string;

  @IsString()
  @IsPgId()
  areaId!: string;

  @IsOptional()
  @IsString()
  @IsPgId()
  derivacionId?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  vigenteHasta?: string;

  @Transform(limpiar)
  @IsString()
  @IsNotEmpty()
  @Length(3, 500)
  motivo!: string;
}

export class RestablecerContrasenaDto {
  @IsString()
  @Length(12, 128)
  contrasenaTemporal!: string;

  @IsString()
  @Length(12, 128)
  confirmarContrasena!: string;
}
