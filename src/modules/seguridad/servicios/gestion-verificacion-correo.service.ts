import { BadRequestException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DataSource } from "typeorm";

import { CorreoService } from "./correo.service";
import { VerificacionCorreoService } from "./verificacion-correo.service";

@Injectable()
export class GestionVerificacionCorreoService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly correoService: CorreoService,
    private readonly verificacionCorreo: VerificacionCorreoService,
  ) {}

  async solicitarVerificacion(usuarioId: string) {
    const urlBase = this.configService.get<string>("VERIFICACION_CORREO_URL");

    if (!urlBase) {
      throw new Error("Falta configurar VERIFICACION_CORREO_URL");
    }

    const token = this.verificacionCorreo.generarToken();
    const tokenHash = this.verificacionCorreo.generarHash(token);
    const expiracion = this.verificacionCorreo.calcularExpiracion();

    const resultado = await this.dataSource.transaction(async (manager) => {
      const usuarios: Array<{
        id_usuario: string;
        correo_electronico: string | null;
        correo_verificado_en: Date | null;
      }> = await manager.query(
        `
          SELECT
            id_usuario::text,
            correo_electronico,
            correo_verificado_en
          FROM new_horizons.usuario
          WHERE id_usuario = $1::bigint
            AND activo = TRUE
          FOR UPDATE
          `,
        [usuarioId],
      );

      if (usuarios.length === 0) {
        return {
          estado: "no_disponible" as const,
        };
      }

      const usuario = usuarios[0];

      if (!usuario.correo_electronico) {
        return {
          estado: "sin_correo" as const,
        };
      }

      if (usuario.correo_verificado_en) {
        return {
          estado: "verificado" as const,
        };
      }

      const solicitudes: Array<{ total: string }> = await manager.query(
        `
            SELECT COUNT(*)::text AS total
            FROM new_horizons.verificacion_correo
            WHERE id_usuario = $1::bigint
              AND creado_en >
                CURRENT_TIMESTAMP - INTERVAL '10 minutes'
            `,
        [usuarioId],
      );

      if (Number(solicitudes[0].total) > 0) {
        return {
          estado: "limite" as const,
        };
      }

      await manager.query(
        `
          INSERT INTO new_horizons.verificacion_correo (
            id_verificacion,
            id_usuario,
            correo_electronico,
            token_hash,
            expira_en
          )
          VALUES (
            $1::uuid,
            $2::bigint,
            $3,
            $4,
            $5
          )
          `,
        [
          randomUUID(),
          usuarioId,
          usuario.correo_electronico,
          tokenHash,
          expiracion,
        ],
      );

      return {
        estado: "pendiente" as const,
        correo: usuario.correo_electronico,
      };
    });

    if (resultado.estado === "no_disponible") {
      return {
        mensaje: "La cuenta no está disponible",
      };
    }

    if (resultado.estado === "sin_correo") {
      return {
        mensaje: "La cuenta no tiene un correo registrado",
      };
    }

    if (resultado.estado === "verificado") {
      return {
        mensaje: "El correo electrónico ya está verificado",
      };
    }

    if (resultado.estado === "limite") {
      return {
        mensaje:
          "Ya se solicitó una verificación recientemente. " +
          "Intente nuevamente más tarde.",
      };
    }

    const enlace = new URL(urlBase);
    enlace.searchParams.set("token", token);

    await this.correoService.enviar({
      destinatario: resultado.correo,
      asunto: "Verificación de correo electrónico - Nuevos Horizontes",
      html: `
        <div style="font-family:Arial,sans-serif;padding:24px">
          <h2>Nuevos Horizontes</h2>
          <p>Hemos recibido una solicitud para verificar
          su dirección de correo electrónico.</p>
          <p>
            <a href="${enlace.toString()}">
              Confirmar mi correo electrónico
            </a>
          </p>
          <p>Este enlace tiene una vigencia de 24 horas.</p>
          <p>Si usted no solicitó esta verificación,
          puede ignorar este mensaje.</p>
        </div>
      `,
      texto:
        "Nuevos Horizontes\n\n" +
        "Para verificar su correo electrónico, acceda al siguiente enlace:\n" +
        enlace.toString() +
        "\n\nPor motivos de seguridad, este enlace expirará en 24 horas.",
    });

    return {
      mensaje: "Se envió un enlace de verificación " + "al correo registrado",
    };
  }

  async confirmarVerificacion(token: unknown) {
    const errorToken = new BadRequestException(
      "El enlace de verificación no es válido o ha expirado",
    );

    if (!this.verificacionCorreo.validarFormato(token)) {
      throw errorToken;
    }

    const tokenHash = this.verificacionCorreo.generarHash(token);

    return this.dataSource.transaction(async (manager) => {
      const solicitudes: Array<{
        id_verificacion: string;
        id_usuario: string;
        correo_electronico: string;
      }> = await manager.query(
        `
        SELECT
          v.id_verificacion::text,
          v.id_usuario::text,
          v.correo_electronico
        FROM new_horizons.verificacion_correo v
        WHERE v.token_hash = $1
          AND v.utilizado_en IS NULL
          AND v.expira_en > CURRENT_TIMESTAMP
        FOR UPDATE OF v
        `,
        [tokenHash],
      );

      if (solicitudes.length === 0) {
        throw errorToken;
      }

      const solicitud = solicitudes[0];

      const usuarios: Array<{
        id_usuario: string;
      }> = await manager.query(
        `
        UPDATE new_horizons.usuario
        SET correo_verificado_en = CURRENT_TIMESTAMP
        WHERE id_usuario = $1::bigint
          AND activo = TRUE
          AND correo_electronico = $2
          AND correo_verificado_en IS NULL
        RETURNING id_usuario::text
        `,
        [solicitud.id_usuario, solicitud.correo_electronico],
      );

      if (usuarios.length === 0) {
        throw errorToken;
      }

      await manager.query(
        `
        UPDATE new_horizons.verificacion_correo
        SET utilizado_en = CURRENT_TIMESTAMP
        WHERE id_verificacion = $1::uuid
          AND utilizado_en IS NULL
        `,
        [solicitud.id_verificacion],
      );

      return {
        mensaje: "Correo electrónico verificado correctamente",
      };
    });
  }
}
