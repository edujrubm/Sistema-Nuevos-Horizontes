import { IsInt, IsString, Length, Min } from "class-validator";

export class MotivoCorreccionDto {
  @IsString()
  @Length(3, 500)
  motivo!: string;
}

export class ConfirmarFormularioDto extends MotivoCorreccionDto {
  @IsInt()
  @Min(1)
  version!: number;
}
