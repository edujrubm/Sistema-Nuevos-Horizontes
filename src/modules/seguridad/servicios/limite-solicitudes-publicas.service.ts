import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

import { IdentificacionLoginService } from "./identificacion-login.service";

@Injectable()
export class LimiteSolicitudesPublicasService {
  private readonly maximoSolicitudes = 5;

  constructor(
    private readonly dataSource: DataSource,
    private readonly identificacionLogin: IdentificacionLoginService,
  ) {}

  async reservarSolicitud(origen: string): Promise<boolean> {
    // Separar los identificadores de recuperación de los del login.
    const identificadorOrigen = this.identificacionLogin.identificarOrigen(
      `recuperacion:${origen}`,
    );

    const filas: Array<{ solicitudes: number }> = await this.dataSource.query(
      `
        INSERT INTO new_horizons.limite_solicitudes_publicas (
          tipo_operacion,
          identificador_origen,
          solicitudes,
          ventana_iniciada_en,
          ultimo_intento_en
        )
        VALUES (
          'recuperacion_contrasena',
          $1,
          1,
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP
        )

        ON CONFLICT (
          tipo_operacion,
          identificador_origen
        )
        DO UPDATE SET
          solicitudes = CASE
            WHEN limite_solicitudes_publicas.ventana_iniciada_en
              <= CURRENT_TIMESTAMP - INTERVAL '15 minutes'
            THEN 1
            ELSE limite_solicitudes_publicas.solicitudes + 1
          END,

          ventana_iniciada_en = CASE
            WHEN limite_solicitudes_publicas.ventana_iniciada_en
              <= CURRENT_TIMESTAMP - INTERVAL '15 minutes'
            THEN CURRENT_TIMESTAMP
            ELSE limite_solicitudes_publicas.ventana_iniciada_en
          END,

          ultimo_intento_en = CURRENT_TIMESTAMP

        WHERE
          limite_solicitudes_publicas.ventana_iniciada_en
            <= CURRENT_TIMESTAMP - INTERVAL '15 minutes'
          OR limite_solicitudes_publicas.solicitudes < $2

        RETURNING solicitudes
        `,
      [identificadorOrigen, this.maximoSolicitudes],
    );

    // Si PostgreSQL no devuelve filas, se agotó la cuota.
    return filas.length > 0;
  }
}
