import {
  IsBoolean,
  IsDateString,
  IsDefined,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Matches,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";

import { CrearBorradorFichaDto } from "./crear-borrador-ficha.dto";
import { CrearLugarOcupacionDto } from "./crear-lugar-ocupacion.dto";
import { CrearResidenciaDto } from "./crear-residencia.dto";

export class IniciarFichaInicialDto {
  @IsDefined()
  @IsString()
  @Length(2, 60)
  nombre!: string;

  @IsOptional()
  @IsIn(["DPI_CUI", "PASAPORTE", "OTRO"])
  tipoDocumento?: "DPI_CUI" | "PASAPORTE" | "OTRO";
  @IsOptional() @IsString() @Length(2, 40) numeroDocumento?: string;
  @IsOptional() @IsString() @Length(2, 40) otroTipoDocumento?: string;
  @IsOptional() @Matches(/^\d+$/) paisEmisorId?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  fechaNacimiento?: string;

  @IsOptional()
  @IsBoolean()
  alfabetismo?: boolean;

  @IsOptional()
  @Matches(/^\d+$/)
  paisOrigenId?: string;

  @IsOptional()
  @Matches(/^\d+$/)
  departamentoOrigenId?: string;

  @IsOptional()
  @Matches(/^\d+$/)
  municipioOrigenId?: string;

  @IsOptional()
  @Matches(/^\d+$/)
  ocupacionId?: string;

  @IsOptional() @IsBoolean() enfermedadPermanente?: boolean;
  @IsOptional() @IsString() @Length(1, 50) nombreEnfermedad?: string;
  @IsOptional() @IsString() @Length(1, 100) tipoTratamiento?: string;
  @IsOptional() @IsString() @Length(1, 100) otrosPadecimientos?: string;
  @IsOptional() @Matches(/^\d+$/) estadoCivilId?: string;
  @IsOptional() @Matches(/^\d+$/) nivelEstudioId?: string;
  @IsOptional() @IsBoolean() estudiaActualmente?: boolean;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CrearLugarOcupacionDto)
  lugarOcupacion?: CrearLugarOcupacionDto;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CrearResidenciaDto)
  residencia?: CrearResidenciaDto;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => CrearBorradorFichaDto)
  fichaInicial!: CrearBorradorFichaDto;
}

/** @deprecated Alias interno para evitar romper los adaptadores existentes. */
export { IniciarFichaInicialDto as CrearBeneficiariaDto };
