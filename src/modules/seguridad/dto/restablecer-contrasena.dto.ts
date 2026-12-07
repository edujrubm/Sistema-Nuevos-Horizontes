import { IsString, Matches, MaxLength, MinLength } from "class-validator";

export class RestablecerContrasenaDto {
  @IsString()
  @Matches(/^[0-9a-f]{64}$/, {
    message: "El token de recuperación no tiene un formato válido",
  })
  token!: string;

  @IsString()
  @MinLength(12, {
    message: "La contraseña debe tener al menos 12 caracteres",
  })
  @MaxLength(128)
  contrasena_nueva!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  confirmar_contrasena!: string;
}
