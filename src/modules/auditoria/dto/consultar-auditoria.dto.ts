import { Transform } from "class-transformer";
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from "class-validator";

const limpiar = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;

export class ConsultarAuditoriaDto {
  @IsOptional()
  @Transform(limpiar)
  @IsString()
  tabla?: string;

  @IsOptional()
  @Transform(limpiar)
  @IsString()
  registroId?: string;

  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  pagina = 1;

  @IsOptional()
  @Transform(({ value }) => Number(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limite = 25;
}

export class ConsultarDetalleAuditoriaDto {
  @Transform(limpiar)
  @IsString()
  @IsNotEmpty()
  @Length(3, 500)
  motivo!: string;
}
