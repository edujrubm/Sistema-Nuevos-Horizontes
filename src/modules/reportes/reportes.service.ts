import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import {
  CAMPOS_OTROS_FICHA,
  esCampoOtroFicha,
  normalizarTextoOtro,
} from "../ficha-inicial/normalizacion-otros";
import { ActualizarEtiquetaOtroDto } from "./dto/actualizar-etiqueta-otro.dto";
import { ConsultarReporteAdministracionDto } from "./dto/consultar-reporte-administracion.dto";
import { ListarReportePersonasDto } from "./dto/listar-reporte-personas.dto";
import {
  CampoOtroReporteria,
  ReportesRepository,
} from "./repositories/reportes.repository";
import { resolverPeriodo } from "./reportes-periodo";
import { exportarListado } from "./exportar-listado";

@Injectable()
export class ReportesService {
  constructor(private readonly repository: ReportesRepository) {}

  async consultarAdministracion(filtro: ConsultarReporteAdministracionDto) {
    const periodo = resolverPeriodo(filtro);
    const data = await this.repository.consultarAdministracion(
      periodo.inicio,
      periodo.finExclusivo,
    );
    return { periodo, data };
  }

  async listarPersonas(filtro: ListarReportePersonasDto) {
    // El plan institucional mantiene Seguimiento fuera de alcance hasta su definición.
    if (filtro.tipo === "SEGUIMIENTO") {
      throw new ForbiddenException("El listado de seguimiento aún no está habilitado.");
    }
    const periodo = resolverPeriodo(filtro);
    const rows = await this.repository.listarPersonas(periodo.inicio, periodo.finExclusivo, filtro);
    const data = rows.slice(0, filtro.limite);
    return { periodo, data, page: { nextCursor: rows.length > filtro.limite ? data.at(-1)?.id ?? null : null, hasMore: rows.length > filtro.limite } };
  }

  async listarValoresOtros() {
    const campos: CampoOtroReporteria[] = Object.entries(
      CAMPOS_OTROS_FICHA,
    ).flatMap(([seccion, camposSeccion]) =>
      camposSeccion.map((campo) => ({ seccion, campo })),
    );
    const rows = await this.repository.listarValoresOtros(campos);
    const data = rows.map((row) => ({
      ...row,
      vecesObservado: Number(row.vecesObservado),
    }));
    return { data };
  }

  async exportarPersonas(filtro: ListarReportePersonasDto, formato: "excel" | "pdf") {
    if (filtro.tipo === "SEGUIMIENTO") {
      throw new ForbiddenException("El listado de seguimiento aún no está habilitado.");
    }
    const periodo = resolverPeriodo(filtro);
    const filas = await this.repository.listarPersonas(periodo.inicio, periodo.finExclusivo, filtro, true);
    return exportarListado(filas, filtro.tipo, formato, `${periodo.inicio} / ${periodo.finExclusivo} (fin exclusivo)`);
  }

  async actualizarEtiqueta(
    entrada: ActualizarEtiquetaOtroDto,
    administradorId: string,
  ) {
    if (!esCampoOtroFicha(entrada.seccion, entrada.campo))
      throw new BadRequestException(
        "El campo indicado no corresponde a una opción Otra u Otros de Ficha Inicial.",
      );
    const valorNormalizado = normalizarTextoOtro(entrada.valorNormalizado);
    if (!valorNormalizado)
      throw new BadRequestException(
        "El valor normalizado debe contener texto y no sólo espacios o puntos.",
      );
    const etiqueta = entrada.etiqueta.trim();
    const fichasActualizadas = await this.repository.actualizarEtiqueta(
      entrada.seccion,
      entrada.campo,
      valorNormalizado,
      etiqueta,
      administradorId,
    );
    if (fichasActualizadas === null)
      throw new NotFoundException(
        "No se encontró el valor normalizado indicado.",
      );
    return {
      data: {
        seccion: entrada.seccion,
        campo: entrada.campo,
        valorNormalizado,
        etiquetaReporteria: etiqueta,
        fichasActualizadas,
      },
    };
  }
}
