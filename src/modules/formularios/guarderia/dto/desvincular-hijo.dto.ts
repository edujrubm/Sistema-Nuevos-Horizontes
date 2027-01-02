import { Transform } from "class-transformer";
import { IsIn, IsString, Length } from "class-validator";

export class DesvincularHijoDto {
  @IsIn(["solicitar", "aprobar", "rechazar"])
  accion!: "solicitar" | "aprobar" | "rechazar";

  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @Length(3, 500)
  motivo!: string;
}
