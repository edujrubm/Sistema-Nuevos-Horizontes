import { ForbiddenException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DataSource, EntityManager } from "typeorm";

import { FormularioSharedRepository } from "./formulario-shared.repository";
import { FormularioAdapterRegistry } from "./formulario-adapter.registry";

describe("FormularioSharedRepository", () => {
  const registro = new FormularioAdapterRegistry();
  const config = {
    get: jest.fn((_: string, fallback: string) => fallback),
  } as unknown as ConfigService;

  it("omite los formularios descartados del listado operativo", async () => {
    const query = jest.fn().mockResolvedValue([]);
    const repository = new FormularioSharedRepository(
      { query } as unknown as DataSource,
      config,
      registro,
    );

    await repository.listar("7", { limite: 25 }, "4");

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("f.estado_codigo <> $2"),
      ["7", "DESCARTADO", "4", "BORRADOR", "CONFIRMADO", 26],
    );
  });

  it("limita los tipos a las áreas con capacidad vigente de creación", async () => {
    const query = jest.fn().mockResolvedValue([]);
    const repository = new FormularioSharedRepository(
      { query } as unknown as DataSource,
      config,
      registro,
    );

    await repository.tipos("4");

    const [sql, parametros] = query.mock.calls[0] as [string, string[]];
    expect(parametros).toEqual(["4"]);
    expect(sql).toContain("WITH roles AS");
    expect(sql).toContain("r.id_area=tf.area_id");
    expect(sql).toContain("rec.tipo_recursos IN");
    expect(sql).toContain("p.tipo_permisos='gestionar'");
    expect(sql).toContain("p.tipo_permisos='crear'");
    expect(sql).toContain("rec.tipo_recursos='fichas_guarderia'");
    expect(sql).toContain("a.vigente_hasta>CURRENT_TIMESTAMP");
  });

  it("cambia a DESCARTADO dentro de la transacción auditada", async () => {
    const manager = {
      query: jest
        .fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ estado: "BORRADOR", version: 2, activo: true, capturadoPor: "4", area: "Legal", areaId: "1" }])
        .mockResolvedValueOnce([{ autorizado: true }])
        .mockResolvedValueOnce([{ existe: true }])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          {
            id: "15",
            estado: "DESCARTADO",
            tipo: "PSICOLOGIA_MUJER",
            detalle: {},
            examenMental: null,
          },
        ]),
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn(
        (callback: (entityManager: EntityManager) => unknown) =>
          callback(manager),
      ),
    } as unknown as DataSource;
    const repository = new FormularioSharedRepository(
      dataSource,
      config,
      registro,
    );

    const resultado = await repository.descartar(
      "15",
      2,
      "Ficha iniciada por equivocación",
      "4",
    );

    expect(resultado).toMatchObject({
      estado: "DESCARTADO",
      formulario: { id: "15", estado: "DESCARTADO" },
    });
    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining("SET estado_codigo=$2"),
      ["15", "DESCARTADO", "Ficha iniciada por equivocación"],
    );
  });

  it("liga la autorización de alta al expediente y al área antes de escribir", async () => {
    const query = jest.fn()
      .mockResolvedValueOnce([{ id: "42", areaId: "3", area: "Psicología", empleadoId: "8" }])
      .mockResolvedValueOnce([{ autorizado: false }]);
    const manager = { query } as unknown as EntityManager;
    const transaction = jest.fn((callback: (manager: EntityManager) => unknown) => callback(manager));
    const repository = new FormularioSharedRepository(
      { transaction } as unknown as DataSource, config, registro,
    );

    await expect(repository.crear("7", {
      tipo: "PSICOLOGIA_MUJER",
      fechaAtencion: "2026-12-10T10:00:00-06:00",
      profesionalId: "8",
      detalle: {},
    }, "4")).rejects.toMatchObject({ status: 403 });
    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("ae.expediente_id=$7::bigint"),
      ["4", "3", "fichas_psicologicas", "Psicología", false, "crear", "42"],
    );
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("rechaza contadores sin persistencia antes de abrir una transacción de alta", async () => {
    const transaction = jest.fn();
    const repository = new FormularioSharedRepository(
      { transaction } as unknown as DataSource,
      config,
      registro,
    );

    await expect(repository.crear("7", {
      tipo: "PSICOLOGIA_MUJER",
      fechaAtencion: "2026-12-10T10:00:00-06:00",
      profesionalId: "8",
      detalle: { hijosVivosReportados: 0 },
    }, "4")).rejects.toMatchObject({
      codigo: "DATOS_INVALIDOS",
      errores: [expect.objectContaining({ campo: "detalle.hijosVivosReportados" })],
    });
    expect(transaction).not.toHaveBeenCalled();
  });

  it("rechaza contadores sin persistencia antes de actualizar el detalle", async () => {
    const manager = {
      query: jest
        .fn()
        .mockResolvedValueOnce([{
          tipo: "PSICOLOGIA_MUJER",
          estado: "BORRADOR",
          version: 1,
          activo: true,
          areaId: "3",
          area: "Psicología",
          capturadoPor: "4",
          profesionalId: "8",
        }])
        .mockResolvedValueOnce([{ autorizado: true }]),
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn((callback: (manager: EntityManager) => unknown) => callback(manager)),
    } as unknown as DataSource;
    const repository = new FormularioSharedRepository(
      dataSource,
      config,
      registro,
    );

    await expect(repository.actualizar("15", {
      version: 1,
      motivo: "Guardar ficha sintética",
      detalle: { hijosFallecidosReportados: 1 },
    }, "4")).rejects.toMatchObject({
      codigo: "DATOS_INVALIDOS",
      errores: [expect.objectContaining({ campo: "detalle.hijosFallecidosReportados" })],
    });
    expect(manager.query).toHaveBeenCalledTimes(2);
    expect(manager.query).not.toHaveBeenCalledWith(
      expect.stringContaining("UPDATE new_horizons.psicologia_mujer"),
      expect.anything(),
    );
  });

  it("deniega la corrección de una ficha confirmada sin autorización vigente", async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([
        {
          tipo: "LEGAL",
          estado: "CONFIRMADO",
          version: 6,
          activo: true,
          areaId: "2",
          area: "Legal",
          capturadoPor: "7",
          profesionalId: "7",
        },
      ])
      .mockResolvedValueOnce([{ autorizado: true }])
      .mockResolvedValueOnce([]);
    const manager = {
      query,
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn((callback: (manager: EntityManager) => unknown) =>
        callback(manager),
      ),
    } as unknown as DataSource;
    const repository = new FormularioSharedRepository(dataSource, config, registro);

    await expect(
      repository.actualizar(
        "15",
        {
          version: 6,
          motivo: "Corrección sintética",
          detalle: { observaciones: "Cambio de prueba" },
        },
        "7",
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const autorizacionSql = query.mock.calls[2][0] as string;
    expect(autorizacionSql).toContain(
      "estado='APROBADA' AND vence_en>clock_timestamp()",
    );
    expect(query).toHaveBeenCalledTimes(3);
    expect(query).not.toHaveBeenCalledWith(
      expect.stringContaining("UPDATE new_horizons.ficha_legal"),
      expect.anything(),
    );
  });
});
