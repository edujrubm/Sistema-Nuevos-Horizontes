import { IsOptional, Matches } from "class-validator";

export class ConsultarReporteAdministracionDto {
  @Matches(/^\d{4}$/, { message: "anio debe tener cuatro dígitos." })
  anio!: string;

  @IsOptional()
  @Matches(/^(?:[1-9]|1[0-2])$/, { message: "mes debe estar entre 1 y 12." })
  mes?: string;
}

