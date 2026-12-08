import { Matches, IsString, MaxLength, IsNotEmpty, IsArray, IsOptional, ArrayUnique, ArrayMaxSize } from "class-validator";
import { IsPgId } from "../../../common/validation/pg-id.validator";

export class CrearSalidaTemporalDto {
  @IsOptional()
  @IsPgId()
  usuarioAsignadoId?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  personaExternaNombre?: string;

  @Matches(/\S/)
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  destino!: string;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(30)
  @IsPgId({ each: true })
  ninoIds?: string[];
}
