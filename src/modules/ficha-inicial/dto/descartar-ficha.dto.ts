import { Transform } from "class-transformer";
import {
  IsInt,
  IsString,
  IsOptional,
  Length,
  Matches,
  Min,
} from "class-validator";

export class DescartarFichaDto {
  @IsInt()
  @Min(1)
  version!: number;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @Length(3, 500)
  @Matches(/\S/, { message: "El motivo no puede contener solo espacios." })
  motivo?: string;
}
