import { HttpStatus } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { randomUUID } from "node:crypto";
import { DataSource } from "typeorm";

import { crearConexionIntegracion } from "./integration-data-source";
import { SeguridadService } from "../seguridad.service";
import { DURACION_SESION_SEGUNDOS } from "../session-policy";
import { RefreshTokenService } from "../servicios/refresh-token.service";

jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtService {},
}));

const describeIntegracion =
  process.env.NH_RUN_INTEGRATION === "1" ? describe : describe.skip;

describeIntegracion("Seguridad - Renovación de sesiones", () => {
  let db: DataSource;
  let usuarioId: string;

  const sesionId = randomUUID();
  const refreshTokens = new RefreshTokenService();
  const firmarJwt = jest.fn().mockResolvedValue("jwt-renovado-prueba");

  beforeAll(async () => {
    db = crearConexionIntegracion();
    await db.initialize();

    const usuarios: Array<{ id_usuario: string }> = await db.query(`
      SELECT id_usuario
      FROM new_horizons.usuario
      WHERE activo = TRUE
      ORDER BY id_usuario
      LIMIT 1
    `);

    if (usuarios.length === 0) {
      throw new Error("No hay usuarios activos en la base de pruebas");
    }

    usuarioId = String(usuarios[0].id_usuario);
  });

  afterAll(async () => {
    if (db?.isInitialized) {
      await db.query(
        `
        DELETE FROM new_horizons.sesion_usuario
        WHERE id_sesion = $1::uuid
        `,
        [sesionId],
      );

      await db.destroy();
    }
  });

  it("rota tokens y rechaza su reutilización o revocación", async () => {
    const tokenInicial = refreshTokens.generarToken();

    await db.query(
      `
      INSERT INTO new_horizons.sesion_usuario (
        id_sesion,
        id_usuario,
        expira_en,
        refresh_token_hash
      )
      VALUES (
        $1::uuid,
        $2::bigint,
        CURRENT_TIMESTAMP + INTERVAL '24 hours',
        $3
      )
      `,
      [sesionId, usuarioId, refreshTokens.generarHash(tokenInicial)],
    );

    const servicio = new SeguridadService(
      {} as never,
      {} as never,
      {} as never,
      { signAsync: firmarJwt } as never,
      db,
      {} as never,
      {} as never,
      refreshTokens,
    );

    // Primera renovación.
    const primera = await servicio.renovarToken(tokenInicial);

    expect(primera.access_token).toBe("jwt-renovado-prueba");
    expect(primera.refresh_token).not.toBe(tokenInicial);
    expect(primera.expires_in).toBeGreaterThan(0);
    expect(primera.expires_in).toBeLessThanOrEqual(
      DURACION_SESION_SEGUNDOS,
    );

    // El token anterior ya no debe funcionar.
    await expect(servicio.renovarToken(tokenInicial)).rejects.toMatchObject({
      status: HttpStatus.UNAUTHORIZED,
    });

    // El nuevo token sí debe funcionar.
    const segunda = await servicio.renovarToken(primera.refresh_token);

    expect(segunda.refresh_token).not.toBe(primera.refresh_token);

    // Revocar la sesión.
    await servicio.logout(usuarioId, sesionId);

    // Una sesión revocada no puede renovarse.
    await expect(
      servicio.renovarToken(segunda.refresh_token),
    ).rejects.toMatchObject({
      status: HttpStatus.UNAUTHORIZED,
    });
  });
});
