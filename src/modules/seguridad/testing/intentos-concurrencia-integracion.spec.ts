import { DataSource } from "typeorm";

import { crearConexionIntegracion } from "./integration-data-source";
import { ControlIntentosService } from "../servicios/control-intentos.service";

const describeIntegracion =
  process.env.NH_RUN_INTEGRATION === "1" ? describe : describe.skip;

describeIntegracion("Seguridad - Concurrencia de intentos", () => {
  let db: DataSource;
  let servicio: ControlIntentosService;

  const cuentaA = "test_concurrencia_cuenta_A";
  const cuentaB = "test_concurrencia_cuenta_B";
  const origen = "test_wifi_compartido";

  beforeAll(async () => {
    db = crearConexionIntegracion();
    await db.initialize();

    servicio = new ControlIntentosService(db);
  });

  afterAll(async () => {
    if (db?.isInitialized) {
      await db.destroy();
    }
  });

  it("procesa diez intentos simultáneos y conserva el bloqueo", async () => {
    try {
      await Promise.all(
        Array.from({ length: 10 }, () =>
          servicio.registrarFallo(cuentaA, origen),
        ),
      );

      const filas: Array<{
        intentos_fallidos: number;
        restringido: boolean;
      }> = await db.query(
        `
        SELECT
          intentos_fallidos,
          restringido_hasta > CURRENT_TIMESTAMP AS restringido
        FROM new_horizons.intentos_autenticacion
        WHERE identificador_cuenta = $1
          AND identificador_origen = $2
        `,
        [cuentaA, origen],
      );

      expect(filas).toHaveLength(1);
      expect(Number(filas[0].intentos_fallidos)).toBe(5);
      expect(filas[0].restringido).toBe(true);

      const resultadoB = await servicio.registrarFallo(cuentaB, origen);

      expect(resultadoB.intentos_fallidos).toBe(1);
      expect(resultadoB.restringido).toBe(false);
    } finally {
      await db.query(
        `
        DELETE FROM new_horizons.intentos_autenticacion
        WHERE identificador_cuenta IN ($1, $2)
          AND identificador_origen = $3
        `,
        [cuentaA, cuentaB, origen],
      );
    }
  });

  it("admite solo cinco reservas simultaneas", async () => {
    const cuenta = "test_reservas_746";
    const origenReserva = "test_wifi_746";

    try {
      const resultados = await Promise.all(
        Array.from({ length: 10 }, () =>
          servicio.reservarIntento(cuenta, origenReserva),
        ),
      );

      const admitidos = resultados.filter((resultado) => resultado.admitido);

      const rechazados = resultados.filter((resultado) => !resultado.admitido);

      expect(admitidos).toHaveLength(5);
      expect(rechazados).toHaveLength(5);

      const filas: Array<{ intentos_fallidos: number }> = await db.query(
        `
          SELECT intentos_fallidos
          FROM new_horizons.intentos_autenticacion
          WHERE identificador_cuenta = $1
            AND identificador_origen = $2
          `,
        [cuenta, origenReserva],
      );

      expect(filas).toHaveLength(1);
      expect(Number(filas[0].intentos_fallidos)).toBe(5);
    } finally {
      await servicio.limpiarIntentos(cuenta, origenReserva);
    }
  });

  it("mantiene reservas independientes en una red compartida", async () => {
    const cuentaA = "test_reserva_747_A";
    const cuentaB = "test_reserva_747_B";
    const origen = "wifi_institucional_747";

    try {
      const reservasA = await Promise.all(
        Array.from({ length: 5 }, () =>
          servicio.reservarIntento(cuentaA, origen),
        ),
      );

      expect(reservasA.every((r) => r.admitido)).toBe(true);

      const sextaReservaA = await servicio.reservarIntento(cuentaA, origen);

      expect(sextaReservaA.admitido).toBe(false);

      const primeraReservaB = await servicio.reservarIntento(cuentaB, origen);

      expect(primeraReservaB.admitido).toBe(true);
      expect(primeraReservaB.intentos).toBe(1);
    } finally {
      await servicio.limpiarIntentos(cuentaA, origen);
      await servicio.limpiarIntentos(cuentaB, origen);
    }
  });

  it("permite reiniciar un contador eliminado explícitamente", async () => {
    const cuenta = "test_limpieza_755";
    const origen = "origen_limpieza_755";

    try {
      const reservas = await Promise.all(
        Array.from({ length: 5 }, () =>
          servicio.reservarIntento(cuenta, origen),
        ),
      );

      expect(reservas.every((r) => r.admitido)).toBe(true);

      const sextaReserva = await servicio.reservarIntento(cuenta, origen);
      expect(sextaReserva.admitido).toBe(false);

      // Limpieza explícita utilizada únicamente en pruebas.
      await servicio.limpiarIntentos(cuenta, origen);

      const nuevaReserva = await servicio.reservarIntento(cuenta, origen);

      expect(nuevaReserva.admitido).toBe(true);
      expect(nuevaReserva.intentos).toBe(1);
    } finally {
      await servicio.limpiarIntentos(cuenta, origen);
    }
  });
});
