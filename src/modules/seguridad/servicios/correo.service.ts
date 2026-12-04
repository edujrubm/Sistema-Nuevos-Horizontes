import {
  Injectable,
  InternalServerErrorException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export interface DatosCorreo {
  destinatario: string;
  asunto: string;
  html: string;
  texto: string;
}

@Injectable()
export class CorreoService {
  private readonly endpoint = "https://api.brevo.com/v3/smtp/email";

  constructor(private readonly config: ConfigService) {}

  async enviar(datos: DatosCorreo): Promise<{ messageId: string }> {
    const apiKey = this.config.get<string>("BREVO_API_KEY");
    const remitente = this.config.get<string>("BREVO_SENDER_EMAIL");
    const nombre = this.config.get<string>("BREVO_SENDER_NAME");

    if (!apiKey || !remitente || !nombre) {
      throw new InternalServerErrorException(
        "El servicio de correo no está configurado",
      );
    }

    try {
      const respuesta = await fetch(this.endpoint, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "api-key": apiKey,
        },
        body: JSON.stringify({
          sender: {
            email: remitente,
            name: nombre,
          },
          to: [{ email: datos.destinatario }],
          subject: datos.asunto,
          htmlContent: datos.html,
          textContent: datos.texto,
        }),
        signal: AbortSignal.timeout(10000),
      });

      if (!respuesta.ok) {
        throw new ServiceUnavailableException(
          "No fue posible enviar el correo institucional",
        );
      }

      const resultado = (await respuesta.json()) as {
        messageId?: string;
      };

      if (!resultado.messageId) {
        throw new ServiceUnavailableException(
          "Brevo no confirmó la recepción del correo",
        );
      }

      return { messageId: resultado.messageId };
    } catch {
      throw new ServiceUnavailableException(
        "El servicio de correo no está disponible",
      );
    }
  }
}
