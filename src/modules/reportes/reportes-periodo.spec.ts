import { resolverPeriodo } from "./reportes-periodo";

describe("resolverPeriodo", () => {
  it("calcula el año completo con fin exclusivo", () => {
    expect(resolverPeriodo({ anio: "2026" })).toEqual({
      anio: 2026,
      mes: null,
      inicio: "2026-01-01",
      finExclusivo: "2027-01-01",
      zonaHoraria: "America/Guatemala",
    });
  });

  it("calcula meses ordinarios y diciembre", () => {
    expect(resolverPeriodo({ anio: "2026", mes: "2" })).toMatchObject({
      inicio: "2026-02-01",
      finExclusivo: "2026-03-01",
    });
    expect(resolverPeriodo({ anio: "2026", mes: "12" })).toMatchObject({
      inicio: "2026-12-01",
      finExclusivo: "2027-01-01",
    });
  });
});

