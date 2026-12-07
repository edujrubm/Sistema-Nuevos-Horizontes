import { ExecutionContext, ForbiddenException } from "@nestjs/common";

import { ReportesAdministracionGuard } from "./reportes-administracion.guard";

function contextoConRol(tipoRol?: string) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        usuario: tipoRol ? { tipo_rol: tipoRol } : undefined,
      }),
    }),
  } as unknown as ExecutionContext;
}

describe("ReportesAdministracionGuard", () => {
  const guard = new ReportesAdministracionGuard();

  it("conserva el acceso administrativo vigente", () => {
    expect(guard.canActivate(contextoConRol("administrador_general"))).toBe(
      true,
    );
  });

  it("deniega por defecto otros roles o una identidad ausente", () => {
    expect(() => guard.canActivate(contextoConRol("directora"))).toThrow(
      ForbiddenException,
    );
    expect(() => guard.canActivate(contextoConRol())).toThrow(
      ForbiddenException,
    );
  });
});

