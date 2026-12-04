import { createHmac } from "node:crypto";

export type TipoIdentificadorIntento = "cuenta" | "origen";

export function generarIdentificadorIntento(
  tipo: TipoIdentificadorIntento,
  valor: string,
  claveSecreta: string,
): string {
  if (!claveSecreta || Buffer.byteLength(claveSecreta, "utf8") < 32) {
    throw new Error(
      "La clave HMAC de autenticación debe tener al menos 32 bytes",
    );
  }

  if (!valor || !valor.trim()) {
    throw new Error("El identificador de autenticación está vacío");
  }

  return createHmac("sha256", claveSecreta)
    .update(tipo)
    .update("\0")
    .update(valor)
    .digest("hex");
}
