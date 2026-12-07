import { Injectable } from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";

@Injectable()
export class TokenRecuperacionService {
  private readonly duracionMinutos = 15;

  generarToken(): string {
    return randomBytes(32).toString("hex");
  }

  generarHash(token: string): string {
    return createHash("sha256").update(token, "utf8").digest("hex");
  }

  validarFormato(token: unknown): token is string {
    return typeof token === "string" && /^[0-9a-f]{64}$/.test(token);
  }

  calcularExpiracion(): Date {
    return new Date(Date.now() + this.duracionMinutos * 60 * 1000);
  }
}
