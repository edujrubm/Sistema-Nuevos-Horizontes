import { PDFDocument } from "pdf-lib";
import { exportarListado } from "./exportar-listado";

const filas = [{ id: "7", nombre: "=Caso <ficticio>", fecha: "2026-01-01", edad: 16,
  departamento: "Departamento ficticio", municipio: "Municipio ficticio" }];

it("exporta numeración, texto seguro y una marca MINGOB en Excel XML", async () => {
  const xml = (await exportarListado(filas, "MINGOB", "excel", "2026-01")).toString("utf8");
  expect(xml).toContain('ss:Type="Number">1</Data>');
  expect(xml).toContain('ss:Type="String">=Caso &lt;ficticio&gt;</Data>');
  expect(xml).toContain("13 a 30 Años / 16 a 30");
  expect(xml.match(/>X<\/Data>/g)).toHaveLength(1);
});

it("genera PDF paginado y un PDF válido para un período vacío", async () => {
  const pdf = await PDFDocument.load(await exportarListado(Array(24).fill(filas[0]), "ANUAL", "pdf", "2026"));
  expect(pdf.getPageCount()).toBe(2);
  const vacio = await PDFDocument.load(await exportarListado([], "MINGOB", "pdf", "2026"));
  expect(vacio.getPageCount()).toBe(1);
});
