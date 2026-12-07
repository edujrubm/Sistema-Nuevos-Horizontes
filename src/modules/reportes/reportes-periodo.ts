import { ConsultarReporteAdministracionDto } from "./dto/consultar-reporte-administracion.dto";

export interface PeriodoReporte {
  anio: number;
  mes: number | null;
  inicio: string;
  finExclusivo: string;
  zonaHoraria: "America/Guatemala";
}

function fecha(anio: number, mes: number, dia: number) {
  return `${anio.toString().padStart(4, "0")}-${mes
    .toString()
    .padStart(2, "0")}-${dia.toString().padStart(2, "0")}`;
}

/** Convierte el filtro anual o mensual a un intervalo cerrado-abierto. */
export function resolverPeriodo(
  filtro: ConsultarReporteAdministracionDto,
): PeriodoReporte {
  const anio = Number(filtro.anio);
  const mes = filtro.mes ? Number(filtro.mes) : null;
  const inicio = fecha(anio, mes ?? 1, 1);
  const finExclusivo = mes
    ? mes === 12
      ? fecha(anio + 1, 1, 1)
      : fecha(anio, mes + 1, 1)
    : fecha(anio + 1, 1, 1);
  return { anio, mes, inicio, finExclusivo, zonaHoraria: "America/Guatemala" };
}

