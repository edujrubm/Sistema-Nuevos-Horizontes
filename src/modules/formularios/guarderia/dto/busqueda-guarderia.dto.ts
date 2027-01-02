import { Transform } from "class-transformer";
import { IsOptional, IsString, Length, Matches } from "class-validator";
import { ListaDto } from "../../../../common/dto/pagina.dto";

export class BuscarGuarderiaDto extends ListaDto {
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @Length(2, 100)
  termino!: string;
}

export class ListarHijosGuarderiaDto extends ListaDto {
  @IsOptional()
  @Matches(/^[1-9]\d{0,17}$/)
  ninoId?: string;
}
