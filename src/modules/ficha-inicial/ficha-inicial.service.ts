import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ErrorPublicoException } from "../../common/errors/error-publico.exception";
import { BeneficiariasService } from "../beneficiarias/beneficiarias.service";
import { CrearBeneficiariaDto } from "../beneficiarias/dto/crear-beneficiaria.dto";

import { ActualizarPaginaDto } from "./dto/actualizar-pagina.dto";
import { ActualizarSeccionDto } from "./dto/actualizar-seccion.dto";
import { ConfirmarFichaDto } from "./dto/confirmar-ficha.dto";
import { DescartarFichaDto } from "./dto/descartar-ficha.dto";
import { ListarFichasDto } from "./dto/listar-fichas.dto";
import { IniciarFichaInicialDto } from "./dto/iniciar-ficha-inicial.dto";
import {
  esPaginaFicha,
  esSeccionFicha,
  PAGINAS_FICHA,
  SECCIONES_FICHA,
  SECCIONES_REQUERIDAS_FICHA,
} from "./ficha-inicial.constants";
import { FichaInicialRepository } from "./repositories/ficha-inicial.repository";
import { prepararCamposOtros } from "./normalizacion-otros";

@Injectable()
export class FichaInicialService {
  constructor(
    private readonly repository: FichaInicialRepository,
    private readonly beneficiarias: BeneficiariasService,
  ) {}

  private normalizarOtros(secciones: Record<string, Record<string, unknown>>) {
    const invalidas = Object.entries(secciones).filter(
      ([, valor]) =>
        valor === null || typeof valor !== "object" || Array.isArray(valor),
    );
    if (invalidas.length)
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "Cada sección debe ser un objeto.",
        invalidas.map(([seccion]) => ({
          campo: seccion,
          mensaje: "Envía un objeto con los campos de la sección.",
        })),
      );
    if (
      Object.prototype.hasOwnProperty.call(
        secciones.salud ?? {},
        "tiempoGestacionSemanas",
      )
    )
      throw new ErrorPublicoException(
        400,
        "CAMPO_NO_PERMITIDO",
        "La solicitud contiene un campo que no se captura en la ficha inicial.",
        [
          {
            campo: "salud.tiempoGestacionSemanas",
            mensaje: "Este dato no se captura en Ficha Inicial.",
          },
        ],
      );
    // Los campos de selección múltiple se validan en su propio repositorio.
    const camposCatalogo = new Set([
      "seleccion",
      "factores",
      "vinculosAgresores",
      "tiposDiscapacidad",
      "situacionSocioeconomica",
      "etniaDeclarada",
      "ocupacionDeclarada",
      "estadoCivilDeclarado",
      "nivelEscolaridadDeclarado",
      "etniaId",
      "ocupacionId",
      "estadoCivilId",
      "nivelEstudioId",
    ]);
    const multiples = Object.entries(secciones).flatMap(
      ([seccion, contenido]) =>
        Object.entries(contenido)
          .filter(
            ([campo, valor]) =>
              camposCatalogo.has(campo) &&
              !(campo === "seleccion" && (seccion === "tipos-violencia" || seccion === "objetos-agresion")) &&
              Array.isArray(valor) &&
              valor.length > 1,
          )
          .map(([campo]) => ({
            campo: `${seccion}.${campo}`,
            mensaje: "Selecciona una sola opción del catálogo.",
          })),
    );
    if (multiples.length)
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "Revisa las selecciones señaladas.",
        multiples,
      );
    const telefonosPorSeccion: Record<string, readonly string[]> = {
      residencia: ["telefonoCasa", "telefonoCelular", "telefonoPersonaEnlace", "celularPersonaEnlace"],
      "datos-generales": ["telefonoTrabajoOEstudio"],
      agresores: ["telefono"],
    };
    const telefonosInvalidos = Object.entries(telefonosPorSeccion).flatMap(
      ([seccion, campos]) => campos
        .filter((campo) => {
          const valor = secciones[seccion]?.[campo];
          return valor != null && valor !== "" &&
            (typeof valor !== "string" || !/^\d{8}$/.test(valor));
        })
        .map((campo) => ({
          campo: `${seccion}.${campo}`,
          mensaje: "El teléfono debe contener exactamente 8 dígitos.",
        })),
    );
    if (telefonosInvalidos.length)
      throw new ErrorPublicoException(400, "DATOS_INVALIDOS", "Revisa los teléfonos.", telefonosInvalidos);
    const resultado = prepararCamposOtros(secciones);
    if (resultado.errores.length)
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "Revisa los valores escritos en Otra u Otros.",
        resultado.errores,
      );
    return resultado.secciones;
  }

  iniciar(entrada: IniciarFichaInicialDto, actorId: string) {
    const admision: CrearBeneficiariaDto = {
      nombre: entrada.nombre,
      cui: entrada.cui,
      fechaNacimiento: entrada.fechaNacimiento,
      paisCuiId: entrada.paisCuiId,
      tipoAcompananteId: entrada.tipoAcompananteId,
      nacionalidadPaisId: entrada.nacionalidadPaisId,
      paisOrigenId: entrada.paisOrigenId,
      departamentoOrigenId: entrada.departamentoOrigenId,
      municipioOrigenId: entrada.municipioOrigenId,
      fichaInicial: {
        lugar: entrada.lugar,
        fechaEntrevista: entrada.fechaEntrevista,
        seccionesIniciales: this.normalizarOtros({
          identificacion: Object.fromEntries(
            Object.entries({
              tipoDocumento: entrada.tipoDocumento,
              documentoAlternativo: entrada.documentoAlternativo,
              otroTipoDocumento: entrada.otroTipoDocumento,
            }).filter(([, valor]) => valor !== undefined),
          ),
        }),
      },
    };
    return this.beneficiarias.crear(admision, actorId);
  }

  async listar(filtro: ListarFichasDto, actorId: string) {
    if (filtro.estado === "DESCARTADA") {
      throw new ForbiddenException(
        "No tienes permiso para listar fichas iniciales en ese estado.",
      );
    }
    const filas = await this.repository.listar(filtro, actorId);
    const tieneMas = filas.length > filtro.limite;
    const data = filas.slice(0, filtro.limite);
    return {
      data,
      page: {
        nextCursor: tieneMas ? (data.at(-1)?.id ?? null) : null,
        hasMore: tieneMas,
      },
    };
  }

  async consultar(id: string, actorId: string) {
    const resultado = await this.repository.obtener(id, actorId);
    if (!resultado) throw new NotFoundException("Ficha inicial no encontrada.");
    return {
      data: {
        ...resultado.ficha,
        secciones: resultado.secciones,
        hijos: resultado.hijos,
      },
    };
  }

  async consultarResumenPorBeneficiaria(beneficiariaId: string, actorId: string) {
    const ficha = await this.repository.buscarResumenPorBeneficiaria(beneficiariaId, actorId);
    return { data: ficha };
  }

  async consultarNarrativas(beneficiariaId: string, actorId: string) {
    const secciones = await this.repository.consultarNarrativas(beneficiariaId, actorId);
    if (!secciones) throw new NotFoundException("Ficha inicial no encontrada.");
    return { data: secciones };
  }

  async guardarSeccion(
    id: string,
    seccion: string,
    entrada: ActualizarSeccionDto,
    actorId: string,
  ) {
    if (!esSeccionFicha(seccion))
      throw new BadRequestException({
        code: "INVALID_SECTION",
        message: "La sección no pertenece a la ficha inicial.",
        allowed: SECCIONES_FICHA,
      });
    const resultado = await this.repository.guardarSeccion(
      id,
      seccion,
      this.normalizarOtros({ [seccion]: entrada.contenido })[seccion],
      entrada.versionFicha,
      entrada.motivo,
      actorId,
    );
    if (resultado.estado === "NO_ENCONTRADA")
      throw new NotFoundException("Ficha inicial no encontrada.");
    if (resultado.estado === "CONFIRMADA")
      throw new ConflictException({
        code: "STATE_CONFLICT",
        message: "Una ficha confirmada no puede editarse por este flujo.",
      });
    if (resultado.estado === "CONFLICTO_VERSION")
      throw new ConflictException({
        code: "VERSION_CONFLICT",
        message: "La ficha cambió desde que fue consultada.",
      });
    return {
      data: {
        id: resultado.ficha.id,
        estado: resultado.ficha.estado,
        version: resultado.ficha.version,
        seccion,
      },
    };
  }

  async guardarPagina(
    id: string,
    pagina: string,
    entrada: ActualizarPaginaDto,
    actorId: string,
  ) {
    if (!esPaginaFicha(pagina))
      throw new BadRequestException({
        code: "INVALID_PAGE",
        message: "La página no pertenece a la ficha inicial.",
        allowed: Object.keys(PAGINAS_FICHA),
      });
    if (entrada.hijos?.length && pagina !== "familia")
      throw new ErrorPublicoException(
        400,
        "CAMPO_NO_PERMITIDO",
        "La solicitud contiene campos que esta operación no admite.",
        [
          {
            campo: "hijos",
            mensaje: "Las hijas e hijos solo se guardan en la página Familia.",
          },
        ],
      );
    const hijosInvalidos = (entrada.hijos ?? []).flatMap((hijo, indice) => {
      if (!hijo.id && !hijo.nombre)
        return [
          {
            campo: `hijos[${indice}].nombre`,
            mensaje: "Escribe el nombre para registrar a la hija o hijo.",
          },
        ];
      if (hijo.id && !hijo.version)
        return [
          {
            campo: `hijos[${indice}].version`,
            mensaje: "Consulta la versión vigente antes de guardar cambios.",
          },
        ];
      return [];
    });
    if (hijosInvalidos.length)
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "Revisa los datos señalados antes de continuar.",
        hijosInvalidos,
      );

    const permitidas: readonly string[] = PAGINAS_FICHA[pagina];
    const recibidas = Object.keys(entrada.secciones);
    const invalidas = recibidas.filter(
      (seccion) => !permitidas.includes(seccion),
    );
    if (!recibidas.length || invalidas.length)
      throw new BadRequestException({
        code: "INVALID_PAGE_SECTIONS",
        message:
          "La página debe contener al menos una de sus secciones permitidas.",
        allowedSections: permitidas,
        invalidSections: invalidas,
      });

    // D-04: la completitud corresponde a la confirmación; el borrador admite captura progresiva.
    const seccionesNormalizadas = this.normalizarOtros(entrada.secciones);
    const resultado = await this.repository.guardarPagina(
      id,
      pagina,
      seccionesNormalizadas,
      entrada.hijos ?? [],
      entrada.versionFicha,
      entrada.motivo,
      actorId,
    );
    if (resultado.estado === "NO_ENCONTRADA")
      throw new NotFoundException("Ficha inicial no encontrada.");
    if (resultado.estado === "CONFIRMADA")
      throw new ConflictException({
        code: "STATE_CONFLICT",
        message: "Una ficha confirmada no puede editarse por este flujo.",
      });
    if (resultado.estado === "CONFLICTO_VERSION")
      throw new ConflictException({
        code: "VERSION_CONFLICT",
        message: "La ficha cambió desde que fue consultada.",
      });
    if (resultado.estado === "HIJO_NO_ENCONTRADO")
      throw new ErrorPublicoException(
        404,
        "REGISTRO_NO_ENCONTRADO",
        "No se encontró el registro solicitado.",
      );
    if (resultado.estado === "HIJO_OTRO_EXPEDIENTE")
      throw new ErrorPublicoException(
        409,
        "RELACION_INCOMPATIBLE",
        "Los registros seleccionados no corresponden entre sí. Revisa tu selección.",
      );
    if (resultado.estado === "CONFLICTO_VERSION_HIJO")
      throw new ErrorPublicoException(
        409,
        "VERSION_DESACTUALIZADA",
        "Otra persona modificó este registro. Vuelve a consultarlo antes de guardar.",
      );
    if (resultado.estado === "CUI_DUPLICADO")
      throw new ErrorPublicoException(
        409,
        "REGISTRO_DUPLICADO",
        "Ya existe un registro con estos datos. Revisa el registro existente antes de continuar.",
      );
    if (resultado.estado === "RELACION_INCOMPATIBLE")
      throw new ErrorPublicoException(
        409,
        "RELACION_INCOMPATIBLE",
        "Los registros seleccionados no corresponden entre sí. Revisa tu selección.",
      );
    if (resultado.estado !== "ACTUALIZADA") throw new Error("Resultado de guardado inesperado");
    return {
      data: {
        id: resultado.ficha.id,
        estado: resultado.ficha.estado,
        version: resultado.ficha.version,
        pagina,
        seccionesGuardadas: recibidas,
        hijos: resultado.hijos,
      },
    };
  }

  async confirmar(id: string, entrada: ConfirmarFichaDto, actorId: string) {
    const resultado = await this.repository.confirmar(
      id,
      entrada.version,
      entrada.motivo,
      SECCIONES_REQUERIDAS_FICHA,
      actorId,
    );
    if (resultado.estado === "NO_ENCONTRADA")
      throw new NotFoundException("Ficha inicial no encontrada.");
    if (resultado.estado === "YA_CONFIRMADA")
      throw new ConflictException({
        code: "STATE_CONFLICT",
        message: "La ficha ya fue confirmada.",
      });
    if (resultado.estado === "CONFLICTO_VERSION")
      throw new ConflictException({
        code: "VERSION_CONFLICT",
        message: "La ficha cambió desde que fue consultada.",
      });
    if (resultado.estado === "INCOMPLETA")
      throw new ErrorPublicoException(
        400,
        "SOLICITUD_INCOMPLETA",
        "Faltan secciones obligatorias por guardar antes de confirmar.",
        resultado.faltantes.map((seccion) => ({
          campo: seccion,
          mensaje: `Completa y guarda la sección: ${seccion}.`,
        })),
      );
    return { data: resultado.ficha };
  }

  async descartar(id: string, entrada: DescartarFichaDto, actorId: string) {
    const resultado = await this.repository.descartar(
      id,
      entrada.version,
      entrada.motivo?.trim() || "Descarte manual de borrador por su creadora",
      actorId,
    );
    if (resultado.estado === "NO_ENCONTRADA")
      throw new NotFoundException("Ficha inicial no encontrada.");
    if (resultado.estado === "NO_ES_BORRADOR")
      throw new ConflictException({
        code: "STATE_CONFLICT",
        message: "Solo se puede descartar una ficha inicial en borrador.",
      });
    if (resultado.estado === "CONFLICTO_VERSION")
      throw new ConflictException({
        code: "VERSION_CONFLICT",
        message: "La ficha cambió desde que fue consultada.",
      });
    return { data: resultado.ficha };
  }
}
