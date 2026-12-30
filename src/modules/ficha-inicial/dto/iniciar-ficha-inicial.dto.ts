import {
  IsDateString,
  IsDefined,
  IsOptional,
  IsString,
  Length,
  Matches,
  ValidateIf,
} from "class-validator";
import { IsPgId } from "../../../common/validation/pg-id.validator";

const FECHA_CALENDARIO = /^\d{4}-\d{2}-\d{2}$/;

/** Datos mínimos de la cabecera y de la primera página de la admisión. */
export class IniciarFichaInicialDto {
  @IsDefined() @IsString() @Length(2, 60) nombre!: string;
  @ValidateIf(
    (entrada: IniciarFichaInicialDto) =>
      entrada.tipoDocumento === "DPI_CUI" || entrada.cui !== undefined,
  )
  @IsDefined()
  @Matches(/^\d{13}$/)
  cui?: string;
  @IsDefined()
  @Matches(/^(DPI_CUI|PASAPORTE|OTRO|SIN_DOCUMENTO)$/)
  tipoDocumento!: string;
  @ValidateIf(
    (entrada: IniciarFichaInicialDto) =>
      entrada.tipoDocumento === "PASAPORTE" || entrada.tipoDocumento === "OTRO",
  )
  @IsDefined()
  @IsString()
  @Length(2, 40)
  documentoAlternativo?: string;
  @ValidateIf(
    (entrada: IniciarFichaInicialDto) => entrada.tipoDocumento === "OTRO",
  )
  @IsDefined()
  @IsString()
  @Length(2, 40)
  otroTipoDocumento?: string;
  @IsDefined() @IsDateString({ strict: true }) @Matches(FECHA_CALENDARIO) fechaNacimiento!: string;
  @IsOptional() @IsPgId() nacionalidadPaisId?: string;
  @IsOptional() @IsPgId() paisCuiId?: string;
  @IsOptional() @Matches(/^\d+$/) tipoAcompananteId?: string;
  @IsDefined() @IsPgId() paisOrigenId!: string;
  @IsOptional() @IsPgId() departamentoOrigenId?: string;
  @IsOptional() @IsPgId() municipioOrigenId?: string;
  @IsOptional() @IsString() @Length(2, 100) lugar?: string;
  @IsDefined() @IsDateString({ strict: true }) @Matches(FECHA_CALENDARIO) fechaEntrevista!: string;
}
