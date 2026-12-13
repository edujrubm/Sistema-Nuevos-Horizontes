import { PDFDocument, StandardFonts } from "pdf-lib";
import { FilaListadoReporte, rangoEdadMingob } from "./repositories/reportes.repository";

const rangos = [
  ["0_15", "0 a 13 años / 0 a 15"],
  ["16_30", "13 a 30 Años / 16 a 30"],
  ["31_60", "30 a 60 años / 31 a 60"],
  ["61_MAS", "Mayores de 60 años / 61 a más"],
] as const;

export async function exportarListado(filas: FilaListadoReporte[], tipo: string, formato: "excel" | "pdf", periodo: string) {
  const mingob = tipo === "MINGOB";
  const encabezados = ["N.º", "Beneficiaria", "Fecha de creación",
    ...(mingob ? [...rangos.map(([, etiqueta]) => etiqueta), "Edad sin dato"] : ["Edad"]),
    "Departamento", "Municipio"];
  const datos = filas.map((fila, indice) => {
    const rango = rangoEdadMingob(fila.edad);
    return [indice + 1, fila.nombre, fila.fecha,
      ...(mingob ? [...rangos.map(([codigo]) => codigo === rango ? "X" : ""), rango === null ? "X" : ""] : [fila.edad ?? "Sin dato"]),
      fila.departamento, fila.municipio];
  });
  if (formato === "excel") {
    const escapar = (valor: string | number) => String(valor).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const tabla = [encabezados, ...datos].map(fila => `<Row>${fila.map(valor =>
      `<Cell><Data ss:Type="${typeof valor === "number" ? "Number" : "String"}">${escapar(valor)}</Data></Cell>`).join("")}</Row>`).join("");
    return Buffer.from(`<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="${tipo}"><Table>${tabla}</Table></Worksheet></Workbook>`);
  }

  const pdf = await PDFDocument.create();
  const fuente = await pdf.embedFont(StandardFonts.Helvetica);
  const disponibles = new Set(fuente.getCharacterSet());
  const textoSeguro = (valor: string | number) => [...String(valor)].map(letra =>
    disponibles.has(letra.codePointAt(0)!) ? letra : "?").join("");
  const anchos = mingob ? [28, 150, 84, 76, 76, 76, 94, 56, 86, 86] : [32, 232, 104, 70, 160, 160];
  const filasPorPagina = 23;
  for (let inicio = 0; inicio < Math.max(datos.length, 1); inicio += filasPorPagina) {
    const pagina = pdf.addPage([880, 600]);
    pagina.drawText(`Listado ${tipo} - ${periodo}`, { x: 24, y: 566, font: fuente, size: 14 });
    const pintarFila = (fila: Array<string | number>, y: number) => {
      let x = 24;
      fila.forEach((valor, indice) => {
        const texto = textoSeguro(valor);
        const ancho = anchos[indice] - 5;
        let linea = "";
        let altura = y;
        for (const letra of texto) {
          if (fuente.widthOfTextAtSize(linea + letra, 8) > ancho) {
            pagina.drawText(linea, { x, y: altura, font: fuente, size: 8 });
            linea = "";
            altura -= 9;
          }
          if (altura < y - 9) break;
          linea += letra;
        }
        if (linea) pagina.drawText(linea, { x, y: altura, font: fuente, size: 8 });
        x += anchos[indice];
      });
    };
    pintarFila(encabezados, 538);
    datos.slice(inicio, inicio + filasPorPagina).forEach((fila, indice) => pintarFila(fila, 510 - indice * 21));
    if (!datos.length) pagina.drawText("Sin registros para el periodo.", { x: 24, y: 510, font: fuente, size: 9 });
  }
  return Buffer.from(await pdf.save());
}
