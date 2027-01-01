import { Transform } from "class-transformer";
import { IsDateString, IsIn, IsOptional, IsString, Length, Matches } from "class-validator";

export class EditarHijoGuarderiaDto {
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @Length(2, 60)
  nombre!: string;

  @IsOptional()
  @Matches(/^\d{13}$/)
  cui?: string | null;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  fechaNacimiento!: string;

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @Length(3, 500)
  motivo!: string;
}

export class ResolverEdicionHijoGuarderiaDto {
  @IsIn(["aprobar", "rechazar"])
  accion!: "aprobar" | "rechazar";

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @Length(3, 500)
  motivo!: string;
}
