import { ForbiddenException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { DescargaAutorizacionRepository } from "./repositories/descarga-autorizacion.repository";
import { DocumentosService } from "./documentos.service";
import { UsuarioAutenticado } from "../seguridad/guards/jwt-auth.guard";

describe("Descarga documental autenticada", () => {
  const usuario: UsuarioAutenticado = { id_usuario: "1", id_empleado: "2", id_rol: "3", id_area: "4", id_sesion: "sesion", tipo_rol: "" };

  it("deniega una autorización ausente y no lee metadatos ni bytes", async () => {
    const query = jest.fn().mockResolvedValue([{ autorizado: false }]);
    const autorizacion = new DescargaAutorizacionRepository({ query } as unknown as DataSource);
    const documento = jest.fn();
    const servicio = new DocumentosService({} as never, {} as never, { documento } as never, autorizacion);
    await expect(servicio.archivo("42", usuario)).rejects.toBeInstanceOf(ForbiddenException);
    expect(documento).not.toHaveBeenCalled();
    expect(query).toHaveBeenCalledWith(expect.any(String), ["1", "42", "2", "descargar"]);
  });

  it("no permite llamar a descarga sin identidad", async () => {
    const exigir = jest.fn();
    const servicio = new DocumentosService({} as never, {} as never, {} as never, { exigir } as never);
    await expect(servicio.archivo("42")).rejects.toBeDefined();
    expect(exigir).not.toHaveBeenCalled();
  });

  it("acepta únicamente una autorización booleana positiva", async () => {
    const query = jest.fn().mockResolvedValue([{ autorizado: true }]);
    const autorizacion = new DescargaAutorizacionRepository({ query } as unknown as DataSource);
    await expect(autorizacion.exigir("42", usuario)).resolves.toBeUndefined();
    query.mockResolvedValue([{ autorizado: "true" }]);
    await expect(autorizacion.exigir("42", usuario)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
