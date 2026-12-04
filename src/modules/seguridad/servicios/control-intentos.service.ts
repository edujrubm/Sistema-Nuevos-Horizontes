import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

export interface ResultadoIntento {
  intentos_fallidos: number;
  restringido: boolean;
}

@Injectable()
export class ControlIntentosService {
  private readonly limiteIntentos = 5;

  constructor(private readonly dataSource: DataSource) {}

  async reservarIntento(
    cuenta: string,
    origen: string,
  ): Promise<{ admitido: boolean; intentos: number }> {
    const filas: Array<{ intentos_fallidos: number }> =
      await this.dataSource.query(
        `
        INSERT INTO new_horizons.intentos_autenticacion (
          identificador_cuenta,
          identificador_origen,
          intentos_fallidos,
          ventana_iniciada_en,
          ultimo_intento_en,
          restringido_hasta
        )
        VALUES ($1, $2, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL)

        ON CONFLICT (identificador_cuenta, identificador_origen)
        DO UPDATE SET
          intentos_fallidos = CASE
            WHEN intentos_autenticacion.ventana_iniciada_en
              <= CURRENT_TIMESTAMP - INTERVAL '5 minutes'
            THEN 1
            ELSE intentos_autenticacion.intentos_fallidos + 1
          END,

          ventana_iniciada_en = CASE
            WHEN intentos_autenticacion.ventana_iniciada_en
              <= CURRENT_TIMESTAMP - INTERVAL '5 minutes'
            THEN CURRENT_TIMESTAMP
            ELSE intentos_autenticacion.ventana_iniciada_en
          END,

          ultimo_intento_en = CURRENT_TIMESTAMP,

          restringido_hasta = CASE
            WHEN intentos_autenticacion.ventana_iniciada_en
              <= CURRENT_TIMESTAMP - INTERVAL '5 minutes'
            THEN NULL

            WHEN intentos_autenticacion.intentos_fallidos + 1 >= 5
            THEN CURRENT_TIMESTAMP + INTERVAL '5 minutes'

            ELSE NULL
          END

        WHERE (
          intentos_autenticacion.restringido_hasta IS NULL
          OR intentos_autenticacion.restringido_hasta <= CURRENT_TIMESTAMP
        )
        AND (
          intentos_autenticacion.ventana_iniciada_en
            <= CURRENT_TIMESTAMP - INTERVAL '5 minutes'
          OR intentos_autenticacion.intentos_fallidos < 5
        )

        RETURNING intentos_fallidos
        `,
        [cuenta, origen],
      );

    if (filas.length === 0) {
      return { admitido: false, intentos: 5 };
    }

    return {
      admitido: true,
      intentos: Number(filas[0].intentos_fallidos),
    };
  }

  async estaRestringido(
    identificadorCuenta: string,
    identificadorOrigen: string,
  ): Promise<boolean> {
    const filas: Array<{ restringido: boolean }> = await this.dataSource.query(
      `
        SELECT COALESCE(
          restringido_hasta > CURRENT_TIMESTAMP,
          FALSE
        ) AS restringido
        FROM new_horizons.intentos_autenticacion
        WHERE identificador_cuenta = $1
          AND identificador_origen = $2
        `,
      [identificadorCuenta, identificadorOrigen],
    );

    return filas[0]?.restringido === true;
  }

  async registrarFallo(
    identificadorCuenta: string,
    identificadorOrigen: string,
  ): Promise<ResultadoIntento> {
    const filas: Array<{
      intentos_fallidos: number;
      restringido: boolean;
    }> = await this.dataSource.query(
      `
      INSERT INTO new_horizons.intentos_autenticacion (
        identificador_cuenta,
        identificador_origen,
        intentos_fallidos,
        ventana_iniciada_en,
        ultimo_intento_en,
        restringido_hasta
      )
      VALUES (
        $1,
        $2,
        1,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP,
        NULL
      )
      ON CONFLICT (
        identificador_cuenta,
        identificador_origen
      )
      DO UPDATE SET
        intentos_fallidos = CASE
          WHEN intentos_autenticacion.restringido_hasta
            > CURRENT_TIMESTAMP
          THEN intentos_autenticacion.intentos_fallidos

          WHEN intentos_autenticacion.ventana_iniciada_en
            <= CURRENT_TIMESTAMP - INTERVAL '5 minutes'
          THEN 1
          ELSE intentos_autenticacion.intentos_fallidos + 1
        END,

        ventana_iniciada_en = CASE
          WHEN intentos_autenticacion.restringido_hasta
            > CURRENT_TIMESTAMP
          THEN intentos_autenticacion.ventana_iniciada_en

          WHEN intentos_autenticacion.ventana_iniciada_en
            <= CURRENT_TIMESTAMP - INTERVAL '5 minutes'
          THEN CURRENT_TIMESTAMP
          ELSE intentos_autenticacion.ventana_iniciada_en
        END,

        ultimo_intento_en = CURRENT_TIMESTAMP,

        restringido_hasta = CASE
          WHEN intentos_autenticacion.restringido_hasta
            > CURRENT_TIMESTAMP
          THEN intentos_autenticacion.restringido_hasta

          WHEN intentos_autenticacion.ventana_iniciada_en
            <= CURRENT_TIMESTAMP - INTERVAL '5 minutes'
          THEN NULL

          WHEN intentos_autenticacion.intentos_fallidos + 1 >= $3
          THEN CURRENT_TIMESTAMP + INTERVAL '5 minutes'

          ELSE NULL
        END

      RETURNING
        intentos_fallidos,
        COALESCE(
          restringido_hasta > CURRENT_TIMESTAMP,
          FALSE
        ) AS restringido
      `,
      [identificadorCuenta, identificadorOrigen, this.limiteIntentos],
    );

    return {
      intentos_fallidos: Number(filas[0].intentos_fallidos),
      restringido: filas[0].restringido === true,
    };
  }

  async limpiarIntentos(
    identificadorCuenta: string,
    identificadorOrigen: string,
  ): Promise<void> {
    await this.dataSource.query(
      `
      DELETE FROM new_horizons.intentos_autenticacion
      WHERE identificador_cuenta = $1
        AND identificador_origen = $2
      `,
      [identificadorCuenta, identificadorOrigen],
    );
  }
}
