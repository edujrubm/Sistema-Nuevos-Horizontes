import { Transform } from "class-transformer";
import { IsIn, IsInt, Min, IsOptional, IsString, Matches, MaxLength, ValidateIf } from "class-validator";
const limpiar = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;
/** Usa la versión de la ficha para serializar cualquier cambio del agregado. */
export class DatosResponsableGuarderiaDto {
  @Transform(limpiar)
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  nombre!: string;
  @IsOptional()
  @IsIn(["DPI_CUI", "PASAPORTE", "OTRO"])
  tipoDocumento?: "DPI_CUI" | "PASAPORTE" | "OTRO";

  @ValidateIf((datos) => !datos.tipoDocumento || datos.tipoDocumento === "DPI_CUI")
  @Transform(limpiar)
  @IsString()
  @Matches(/^\d{13}$/)
  cui?: string;

  @ValidateIf((datos) => datos.tipoDocumento === "PASAPORTE" || datos.tipoDocumento === "OTRO")
  @Transform(limpiar)
  @IsString()
  @Matches(/\S/)
  @MaxLength(40)
  numeroDocumento?: string;
  @Transform(limpiar)
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  relacion!: string;
  @Transform(limpiar)
  @IsString()
  @Matches(/\S/)
  @MaxLength(25)
  telefono!: string;
}

export class GuardarResponsableGuarderiaDto extends DatosResponsableGuarderiaDto {
  @IsInt()
  @Min(1)
  version!: number;

  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  motivo!: string;
}
