import {
  IsString,
  IsNotEmpty,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { IsPgId } from "../../../common/validation/pg-id.validator";

export class CrearUsuarioDto {
  @IsString()
  @IsNotEmpty()
  @IsPgId()
  id_empleado!: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(4)
  @MaxLength(60)
  @Matches(/^[a-zA-Z0-9._-]+$/, {
    message:
      "El nombre de usuario solo permite letras, números, puntos, guiones y guiones bajos",
  })
  nombre_usuario!: string;

  @IsString()
  @MinLength(12, {
    message: "La contraseña debe tener al menos 12 caracteres",
  })
  @MaxLength(128)
  contrasena!: string;
}
