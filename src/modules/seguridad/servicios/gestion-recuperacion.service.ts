import { RestablecerContrasenaDto } from "../dto/restablecer-contrasena.dto";
import * as argon2 from "argon2";
import { BadRequestException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DataSource } from "typeorm";

import { CorreoService } from "./correo.service";
import { TokenRecuperacionService } from "./token-recuperacion.service";

@Injectable()
export class GestionRecuperacionService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly correoService: CorreoService,
    private readonly tokenRecuperacion: TokenRecuperacionService,
  ) {}

  async solicitarRecuperacion(correo: unknown) {
    const respuestaGenerica = {
      mensaje:
        "Si existe una cuenta asociada al correo electrónico " +
        "proporcionado, recibirá las instrucciones para " +
        "restablecer su contraseña.",
    };

    if (
      typeof correo !== "string" ||
      correo.trim().length === 0 ||
      correo.length > 254
    ) {
      return respuestaGenerica;
    }

    const correoNormalizado = correo.trim().toLowerCase();

    const urlBase = this.configService.get<string>(
      "RECUPERACION_CONTRASENA_URL",
    );

    if (!urlBase) {
      throw new Error("Falta configurar RECUPERACION_CONTRASENA_URL");
    }

    const token = this.tokenRecuperacion.generarToken();
    const tokenHash = this.tokenRecuperacion.generarHash(token);
    const expiracion = this.tokenRecuperacion.calcularExpiracion();

    const resultado = await this.dataSource.transaction(async (manager) => {
      const usuarios: Array<{
        id_usuario: string;
        correo_electronico: string;
      }> = await manager.query(
        `
          SELECT
            id_usuario::text,
            correo_electronico
          FROM new_horizons.usuario
          WHERE LOWER(correo_electronico) = $1
            AND correo_verificado_en IS NOT NULL
            AND activo = TRUE
          FOR UPDATE
          `,
        [correoNormalizado],
      );

      if (usuarios.length === 0) {
        return null;
      }

      const usuario = usuarios[0];

      const solicitudes: Array<{ total: string }> = await manager.query(
        `
            SELECT COUNT(*)::text AS total
            FROM new_horizons.recuperacion_contrasena
            WHERE id_usuario = $1::bigint
              AND creado_en >
                CURRENT_TIMESTAMP - INTERVAL '10 minutes'
            `,
        [usuario.id_usuario],
      );

      if (Number(solicitudes[0].total) > 0) {
        return null;
      }

      await manager.query(
        `
          INSERT INTO new_horizons.recuperacion_contrasena (
            id_recuperacion,
            id_usuario,
            token_hash,
            expira_en
          )
          VALUES ($1::uuid, $2::bigint, $3, $4)
          `,
        [randomUUID(), usuario.id_usuario, tokenHash, expiracion],
      );

      return {
        correo: usuario.correo_electronico,
      };
    });

    if (!resultado) {
      return respuestaGenerica;
    }

    const enlace = new URL(urlBase);
    enlace.searchParams.set("token", token);

    try {
      await this.correoService.enviar({
        destinatario: resultado.correo,
        asunto: "Restablecimiento de contraseña - Nuevos Horizontes",
        html: `
          <div style="font-family:Arial,sans-serif;padding:24px">
            <h2>Nuevos Horizontes</h2>

            <p>Estimado usuario:</p>

            <p>
              Hemos recibido una solicitud para restablecer
              la contraseña de su cuenta.
            </p>

            <p>
              Para continuar, haga clic en el siguiente enlace:
            </p>

            <p>
              <a href="${enlace.toString()}">
                Restablecer mi contraseña
              </a>
            </p>

            <p>
              Por motivos de seguridad, este enlace expirará
              en 15 minutos y solo podrá utilizarse una vez.
            </p>

            <p>
              Si usted no solicitó este cambio, puede
              ignorar este mensaje. Su contraseña actual
              continuará siendo válida.
            </p>
          </div>
        `,
        texto:
          "Nuevos Horizontes\\n\\n" +
          "Hemos recibido una solicitud para restablecer " +
          "la contraseña de su cuenta.\\n\\n" +
          "Enlace: " +
          enlace.toString() +
          "\\n\\nEl enlace expirará en 15 minutos. " +
          "Si no realizó esta solicitud, puede ignorar " +
          "este mensaje.",
      });
    } catch {
      // No revelar si existe una cuenta o si falló la entrega.
      // La solicitud queda registrada para conservar el límite
      // de frecuencia de envíos.
    }

    return respuestaGenerica;
  }

  async restablecerContrasena(datos: RestablecerContrasenaDto) {
    const errorToken = new BadRequestException(
      "El enlace de recuperación no es válido o ha expirado",
    );

    if (!this.tokenRecuperacion.validarFormato(datos?.token)) {
      throw errorToken;
    }

    if (
      typeof datos.contrasena_nueva !== "string" ||
      datos.contrasena_nueva.length < 12 ||
      datos.contrasena_nueva.length > 128
    ) {
      throw new BadRequestException(
        "La contraseña debe tener entre 12 y 128 caracteres",
      );
    }

    if (datos.contrasena_nueva !== datos.confirmar_contrasena) {
      throw new BadRequestException(
        "La confirmación de la contraseña no coincide",
      );
    }

    const tokenHash = this.tokenRecuperacion.generarHash(datos.token);

    // Calcular el hash antes de abrir la transacción.
    const nuevoHash = await argon2.hash(datos.contrasena_nueva, {
      type: argon2.argon2id,
    });

    return this.dataSource.transaction(async (manager) => {
      // Identificar al propietario sin bloquear todavía el token.
      const propietarios: Array<{ id_usuario: string }> = await manager.query(
        `
          SELECT id_usuario::text
          FROM new_horizons.recuperacion_contrasena
          WHERE token_hash = $1
            AND utilizado_en IS NULL
            AND expira_en > CURRENT_TIMESTAMP
          `,
        [tokenHash],
      );

      if (propietarios.length === 0) {
        throw errorToken;
      }

      const usuarioId = propietarios[0].id_usuario;

      // Mantener el mismo orden de bloqueos que cambiarContrasena:
      // primero usuario y después tokens.
      const usuarios: Array<{
        id_usuario: string;
        contrasena_hash: string;
      }> = await manager.query(
        `
        SELECT
          id_usuario::text,
          contrasena_hash
        FROM new_horizons.usuario
        WHERE id_usuario = $1::bigint
          AND activo = TRUE
          AND correo_electronico IS NOT NULL
          AND correo_verificado_en IS NOT NULL
        FOR UPDATE
        `,
        [usuarioId],
      );

      if (usuarios.length === 0) {
        throw errorToken;
      }

      // Revalidar y bloquear el token después de bloquear la cuenta.
      // Es indispensable porque otra transacción pudo consumirlo.
      const solicitudes: Array<{
        id_recuperacion: string;
        id_usuario: string;
      }> = await manager.query(
        `
        SELECT
          id_recuperacion::text,
          id_usuario::text
        FROM new_horizons.recuperacion_contrasena
        WHERE token_hash = $1
          AND id_usuario = $2::bigint
          AND utilizado_en IS NULL
          AND expira_en > CURRENT_TIMESTAMP
        FOR UPDATE
        `,
        [tokenHash, usuarioId],
      );

      if (solicitudes.length === 0) {
        throw errorToken;
      }

      const solicitud = solicitudes[0];

      // Impedir reutilizar la contraseña anterior.
      let contrasenaReutilizada = false;

      try {
        contrasenaReutilizada = await argon2.verify(
          usuarios[0].contrasena_hash,
          datos.contrasena_nueva,
        );
      } catch {
        throw new BadRequestException(
          "No fue posible validar la contraseña anterior",
        );
      }

      if (contrasenaReutilizada) {
        throw new BadRequestException(
          "La contraseña nueva debe ser diferente de la anterior",
        );
      }

      // Actualizar la contraseña.
      await manager.query(
        `
        UPDATE new_horizons.usuario
        SET
          contrasena_hash = $2,
          debe_cambiar_contrasena = FALSE
        WHERE id_usuario = $1::bigint
          AND activo = TRUE
        `,
        [solicitud.id_usuario, nuevoHash],
      );

      // Invalidar todos los enlaces de recuperación pendientes.
      await manager.query(
        `
        UPDATE new_horizons.recuperacion_contrasena
        SET utilizado_en = CURRENT_TIMESTAMP
        WHERE id_usuario = $1::bigint
          AND utilizado_en IS NULL
        `,
        [solicitud.id_usuario],
      );

      // Revocar todas las sesiones y sus refresh tokens.
      await manager.query(
        `
        UPDATE new_horizons.sesion_usuario
        SET
          revocado_en = CURRENT_TIMESTAMP,
          refresh_token_hash = NULL
        WHERE id_usuario = $1::bigint
          AND revocado_en IS NULL
        `,
        [solicitud.id_usuario],
      );

      // Registrar auditoría sin almacenar contraseñas ni tokens.
      await manager.query(
        `
        INSERT INTO new_horizons.revision_registro (
          tabla,
          registro_id,
          operacion,
          anterior,
          nuevo,
          actor_id,
          motivo
        )
        VALUES (
          'usuario',
          $1,
          'RESTABLECIMIENTO_CONTRASENA',
          NULL,
          jsonb_build_object(
            'sesiones_revocadas', true
          ),
          $2::bigint,
          'Restablecimiento de contraseña mediante correo verificado'
        )
        `,
        [solicitud.id_usuario, solicitud.id_usuario],
      );

      return {
        mensaje:
          "Su contraseña se ha restablecido correctamente. " +
          "Inicie sesión con sus nuevas credenciales.",
      };
    });
  }
}
