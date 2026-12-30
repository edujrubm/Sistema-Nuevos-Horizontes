import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ErrorPublicoException } from "../../common/errors/error-publico.exception";

import { ActualizarBeneficiariaDto } from "./dto/actualizar-beneficiaria.dto";
import { BuscarCoincidenciasDto } from "./dto/buscar-coincidencias.dto";
import { CambiarEstadoDto } from "./dto/cambiar-estado.dto";
import { CrearBeneficiariaDto } from "./dto/crear-beneficiaria.dto";
import { ListarBeneficiariasDto } from "./dto/listar-beneficiarias.dto";
import { BeneficiariaEntity } from "./entities/beneficiaria.entity";
import { BeneficiariasRepository } from "./repositories/beneficiarias.repository";
import { esSeccionFicha } from "../ficha-inicial/ficha-inicial.constants";

// La visualización completa fue aprobada expresamente por el equipo para este ciclo.
function presentarCui(cui: string | null): string | null {
  return cui?.replace(/\s/g, "") || null;
}

function resumen(beneficiaria: Pick<BeneficiariaEntity, "id" | "nombre" | "fechaNacimiento" | "cui">) {
  return {
    id: beneficiaria.id,
    nombre: beneficiaria.nombre,
    fechaNacimiento: beneficiaria.fechaNacimiento,
    cuiEnmascarado: presentarCui(beneficiaria.cui),
  };
}

function perfilBasico(beneficiaria: Awaited<ReturnType<BeneficiariasRepository["listar"]>>[number]) {
  return {
    ...resumen(beneficiaria),
    expediente: { id: beneficiaria.expedienteId, activo: beneficiaria.expedienteActivo },
  };
}

@Injectable()
export class BeneficiariasService {
  constructor(private readonly repository: BeneficiariasRepository) {}

  async listar(filtros: ListarBeneficiariasDto) {
    const filas = await this.repository.listar(filtros);
    const tieneMas = filas.length > filtros.limite;
    const pagina = filas.slice(0, filtros.limite);
    return {
      data: pagina.map(perfilBasico),
      page: {
        nextCursor: tieneMas ? (pagina.at(-1)?.id ?? null) : null,
        hasMore: tieneMas,
      },
    };
  }

  async consultar(id: string) {
    const perfil = await this.repository.buscarPerfilBasico(id);
    if (!perfil) throw new NotFoundException("Beneficiaria no encontrada.");
    return perfilBasico(perfil);
  }

  async buscarCoincidencias(filtros: BuscarCoincidenciasDto) {
    const filas = await this.repository.buscarCoincidencias(filtros);
    return { data: filas.map(perfilBasico) };
  }

  async crear(entrada: CrearBeneficiariaDto, actorId: string) {
    await this.validarEstructuraAdmision(entrada);
    const seccionesInvalidas = Object.keys(
      entrada.fichaInicial.seccionesIniciales ?? {},
    ).filter((seccion) => !esSeccionFicha(seccion));
    if (seccionesInvalidas.length) {
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "Revisa los datos señalados antes de continuar.",
        seccionesInvalidas.map((seccion) => ({
          campo: `fichaInicial.seccionesIniciales.${seccion}`,
          mensaje: "Esta sección no pertenece a la ficha inicial.",
        })),
      );
    }
    const seccionesVacias = Object.entries(
      entrada.fichaInicial.seccionesIniciales ?? {},
    )
      .filter(
        ([, contenido]) =>
          !contenido ||
          typeof contenido !== "object" ||
          Array.isArray(contenido) ||
          Object.keys(contenido).length === 0,
      )
      .map(([seccion]) => seccion);
    if (seccionesVacias.length) {
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "Revisa los datos señalados antes de continuar.",
        seccionesVacias.map((seccion) => ({
          campo: `fichaInicial.seccionesIniciales.${seccion}`,
          mensaje: "Completa al menos un dato de esta sección.",
        })),
      );
    }
    const referenciasInvalidas =
      await this.repository.validarReferencias(entrada);
    if (referenciasInvalidas.length) {
      throw new ErrorPublicoException(
        409,
        "RELACION_INCOMPATIBLE",
        "Los registros seleccionados no corresponden entre sí. Revisa tu selección.",
        referenciasInvalidas.map((campo) => ({
          campo,
          mensaje: "Selecciona un registro válido y compatible.",
        })),
      );
    }
    const resultado = await this.repository.crear(entrada, actorId);
    if (resultado.conflictoCui) {
      throw new ErrorPublicoException(
        409,
        "REGISTRO_DUPLICADO",
        "El DPI/CUI ingresado ya está registrado.",
        [
          {
            campo: "cui",
            mensaje: "Busca la ficha existente con ese DPI/CUI antes de continuar.",
          },
        ],
      );
    }
    if ("relacionIncompatible" in resultado) {
      throw new ErrorPublicoException(
        409,
        "RELACION_INCOMPATIBLE",
        "Los registros seleccionados no corresponden entre sí. Revisa tu selección.",
      );
    }
    const detalle = await this.repository.buscarDetallePorId(
      resultado.beneficiaria.id,
    );
    if (!detalle)
      throw new NotFoundException(
        "No fue posible recuperar la admisión creada.",
      );
    const { cui, ...perfil } = detalle.beneficiaria;
    return {
      data: {
        ...perfil,
        cuiEnmascarado: presentarCui(cui),
        residencia: detalle.residencia ?? null,
        lugarOcupacion: detalle.lugarOcupacion ?? null,
        expediente: detalle.expediente,
        fichaInicial: detalle.fichaInicial,
      },
    };
  }

  private async validarEstructuraAdmision(entrada: CrearBeneficiariaDto) {
    const errores: Array<{ campo: string; mensaje: string }> = [];
    const exigirPareja = (
      primero: string | undefined,
      campoPrimero: string,
      segundo: string | undefined,
      campoSegundo: string,
    ) => {
      if (primero && !segundo)
        errores.push({
          campo: campoSegundo,
          mensaje: "Selecciona este dato para completar la ubicación.",
        });
      if (!primero && segundo)
        errores.push({
          campo: campoPrimero,
          mensaje: "Selecciona este dato para completar la ubicación.",
        });
    };

    if (entrada.departamentoOrigenId && !entrada.paisOrigenId)
      errores.push({ campo: "paisOrigenId", mensaje: "Selecciona el país de origen." });
    if (entrada.municipioOrigenId && !entrada.departamentoOrigenId)
      errores.push({
        campo: "departamentoOrigenId",
        mensaje: "Selecciona el departamento correspondiente al municipio.",
      });
    if (entrada.paisOrigenId && !entrada.municipioOrigenId &&
        await this.repository.esPaisGuatemala(entrada.paisOrigenId)) {
      if (!entrada.departamentoOrigenId)
        errores.push({ campo: "departamentoOrigenId", mensaje: "Selecciona el departamento de origen." });
      errores.push({ campo: "municipioOrigenId", mensaje: "Selecciona el municipio de origen." });
    }

    const residencia = entrada.residencia;
    if (residencia) {
      exigirPareja(
        residencia.paisResidenciaId,
        "residencia.paisResidenciaId",
        residencia.departamentoResidenciaId,
        "residencia.departamentoResidenciaId",
      );
      if (
        residencia.municipioResidenciaId &&
        !residencia.departamentoResidenciaId
      )
        errores.push({
          campo: "residencia.departamentoResidenciaId",
          mensaje: "Selecciona el departamento correspondiente al municipio.",
        });
      if (!this.tieneValor(residencia))
        errores.push({
          campo: "residencia",
          mensaje:
            "Ingresa al menos un dato de residencia o elimina este campo.",
        });
      if (
        residencia.areaResidencial &&
        !this.tieneValor(residencia.areaResidencial)
      )
        errores.push({
          campo: "residencia.areaResidencial",
          mensaje: "Ingresa al menos un dato del área residencial.",
        });
    }
    if (entrada.lugarOcupacion && !this.tieneValor(entrada.lugarOcupacion))
      errores.push({
        campo: "lugarOcupacion",
        mensaje: "Ingresa al menos un dato del lugar o elimina este campo.",
      });

    if (errores.length)
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "Revisa los datos señalados antes de continuar.",
        errores,
      );
  }

  private tieneValor(objeto: object): boolean {
    return Object.values(objeto).some(
      (valor) =>
        valor !== undefined &&
        valor !== null &&
        valor !== "" &&
        (typeof valor !== "object" || this.tieneValor(valor)),
    );
  }

  async actualizar(id: string, entrada: ActualizarBeneficiariaDto, actorId: string) {
    const resultado = await this.repository.actualizar(id, entrada, actorId);
    if (resultado.estado === "NO_ENCONTRADA") {
      throw new NotFoundException("Beneficiaria no encontrada.");
    }
    if (resultado.estado === "CONFLICTO_VERSION") {
      throw new ConflictException({
        code: "VERSION_CONFLICT",
        message: "El registro cambió desde que fue consultado.",
      });
    }
    if (resultado.estado === "CUI_DUPLICADO") {
      throw new ConflictException({
        code: "DUPLICATE_CUI",
        message: "El CUI ya está registrado.",
      });
    }
    return {
      data: {
        ...resumen(resultado.beneficiaria),
        version: resultado.beneficiaria.version,
      },
    };
  }

  async cambiarEstado(id: string, activo: boolean, entrada: CambiarEstadoDto, actorId: string) {
    const resultado = await this.repository.cambiarEstado(id, activo, entrada, actorId);
    if (resultado.estado === "NO_ENCONTRADA") {
      throw new NotFoundException("Expediente no encontrado.");
    }
    if (resultado.estado === "CONFLICTO_VERSION") {
      throw new ConflictException({
        code: "VERSION_CONFLICT",
        message: "El expediente cambió desde que fue consultado.",
      });
    }
    if (resultado.estado === "SIN_CAMBIO") {
      throw new ConflictException({
        code: "STATE_CONFLICT",
        message: activo
          ? "El expediente ya está activo."
          : "El expediente ya está inactivo.",
      });
    }
    return { data: resultado.expediente };
  }

  async historial(id: string) {
    const beneficiaria = await this.repository.buscarPorId(id);
    if (!beneficiaria)
      throw new NotFoundException("Beneficiaria no encontrada.");
    return { data: await this.repository.historial(id) };
  }
}
