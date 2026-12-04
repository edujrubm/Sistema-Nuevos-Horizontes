import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { generarIdentificadorIntento } from "./identificadores-intentos";

@Injectable()
export class IdentificacionLoginService {
  private readonly claveSecreta: string;

  constructor(private readonly configService: ConfigService) {
    this.claveSecreta =
      this.configService.getOrThrow<string>("AUTH_HMAC_SECRET");

    if (Buffer.byteLength(this.claveSecreta, "utf8") < 32) {
      throw new Error("AUTH_HMAC_SECRET debe tener al menos 32 bytes");
    }
  }

  identificarCuenta(nombreUsuario: string): string {
    return generarIdentificadorIntento(
      "cuenta",
      nombreUsuario,
      this.claveSecreta,
    );
  }

  identificarOrigen(ip: string): string {
    return generarIdentificadorIntento("origen", ip, this.claveSecreta);
  }
}
