import { generarIdentificadorIntento } from "./identificadores-intentos";

describe("Seguridad - Identificadores de autenticación", () => {
  const clave = "clave-secreta-de-pruebas-con-32-caracteres-minimo";

  it("genera identificadores SHA-256 de 64 caracteres", () => {
    const resultado = generarIdentificadorIntento(
      "cuenta",
      "trabajador1",
      clave,
    );

    expect(resultado).toMatch(/^[a-f0-9]{64}$/);
    expect(resultado).not.toContain("trabajador1");
  });

  it("genera el mismo resultado con los mismos datos", () => {
    const primero = generarIdentificadorIntento("cuenta", "trabajador1", clave);

    const segundo = generarIdentificadorIntento("cuenta", "trabajador1", clave);

    expect(primero).toBe(segundo);
  });

  it("distingue diferentes trabajadores", () => {
    const primero = generarIdentificadorIntento("cuenta", "trabajador1", clave);

    const segundo = generarIdentificadorIntento("cuenta", "trabajador2", clave);

    expect(primero).not.toBe(segundo);
  });

  it("distingue identificadores de cuenta y origen", () => {
    const cuenta = generarIdentificadorIntento("cuenta", "192.168.1.10", clave);

    const origen = generarIdentificadorIntento("origen", "192.168.1.10", clave);

    expect(cuenta).not.toBe(origen);
  });

  it("rechaza claves secretas demasiado cortas", () => {
    expect(() =>
      generarIdentificadorIntento("cuenta", "trabajador1", "123"),
    ).toThrow();
  });

  it("rechaza identificadores vacíos", () => {
    expect(() => generarIdentificadorIntento("cuenta", "", clave)).toThrow();
  });
});
