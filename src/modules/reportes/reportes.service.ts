import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  CAMPOS_OTROS_FICHA,
  esCampoOtroFicha,
  normalizarTextoOtro,
} from "../ficha-inicial/normalizacion-otros";
import { ActualizarEtiquetaOtroDto } from "./dto/actualizar-etiqueta-otro.dto";
import { ConsultarReporteAdministracionDto } from "./dto/consultar-reporte-administracion.dto";
import {
  CampoOtroReporteria,
  ReportesRepository,
} from "./repositories/reportes.repository";
import { resolverPeriodo } from "./reportes-periodo";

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
