import { DataSource } from "typeorm";
import { ControlIntentosService } from "./control-intentos.service";

describe("Seguridad - Control de intentos", () => {
  const db = {
    query: jest.fn(),
  };

  let servicio: ControlIntentosService;

  const cuenta = "hash_cuenta_prueba";
  const origen = "hash_origen_prueba";

  beforeEach(() => {
    jest.resetAllMocks();

    servicio = new ControlIntentosService(db as unknown as DataSource);
  });

  it("permite continuar cuando no existen intentos", async () => {
    db.query.mockResolvedValue([]);

    const restringido = await servicio.estaRestringido(cuenta, origen);

    expect(restringido).toBe(false);
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("intentos_autenticacion"),
      [cuenta, origen],
    );
  });

  it("identifica una restricción vigente", async () => {
    db.query.mockResolvedValue([{ restringido: true }]);

    const restringido = await servicio.estaRestringido(cuenta, origen);

    expect(restringido).toBe(true);
  });

  it("registra un intento fallido", async () => {
    db.query.mockResolvedValue([{ intentos_fallidos: 1, restringido: false }]);

    const resultado = await servicio.registrarFallo(cuenta, origen);

    expect(resultado).toEqual({
      intentos_fallidos: 1,
      restringido: false,
    });

    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("ON CONFLICT"),
      [cuenta, origen, 5],
    );
  });

  it("detecta cuando se alcanza el límite", async () => {
    db.query.mockResolvedValue([{ intentos_fallidos: 5, restringido: true }]);

    const resultado = await servicio.registrarFallo(cuenta, origen);

    expect(resultado).toEqual({
      intentos_fallidos: 5,
      restringido: true,
    });
  });

  it("limpia únicamente los intentos de la cuenta y origen", async () => {
    db.query.mockResolvedValue([]);

    await servicio.limpiarIntentos(cuenta, origen);

    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining(
        "DELETE FROM new_horizons.intentos_autenticacion",
      ),
      [cuenta, origen],
    );

    expect(db.query).toHaveBeenCalledTimes(1);
  });
});
