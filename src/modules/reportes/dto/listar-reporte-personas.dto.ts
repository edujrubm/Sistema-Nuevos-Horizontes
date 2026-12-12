import { IsIn, IsInt, IsOptional, Matches, Max, Min } from "class-validator";
import { Type } from "class-transformer";

/** Filtros paginados para los listados institucionales de sólo lectura. */
export class ListarReportePersonasDto {
  @Matches(/^\d{4}$/) anio!: string;
  @IsOptional() @Matches(/^(?:[1-9]|1[0-2])$/) mes?: string;
  @IsIn(["SEGUIMIENTO", "MINGOB", "ANUAL"]) tipo!: "SEGUIMIENTO" | "MINGOB" | "ANUAL";
  @IsOptional() @Matches(/^\d+$/) cursor?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limite = 25;
}
