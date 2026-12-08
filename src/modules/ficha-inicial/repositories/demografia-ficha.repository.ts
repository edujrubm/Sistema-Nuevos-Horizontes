import { EntityManager } from "typeorm";
import { ErrorPublicoException } from "../../../common/errors/error-publico.exception";
import {
  EstadoCivilFicha,
  EtniaFicha,
  OcupacionFicha,
  EscolaridadFicha,
} from "../entities/demografia-ficha.entity";

const campos = [
  {
    etiqueta: "estadoCivilDeclarado",
    id: "estadoCivilId",
    catalogo: EstadoCivilFicha,
    detalle: null,
  },
  {
    etiqueta: "etniaDeclarada",
    id: "etniaId",
    catalogo: EtniaFicha,
    detalle: "otraEtnia",
  },
  {
    etiqueta: "ocupacionDeclarada",
    id: "ocupacionId",
    catalogo: OcupacionFicha,
    detalle: "otraOcupacion",
  },
  {
    etiqueta: "nivelEscolaridadDeclarado",
    id: "nivelEstudioId",
    catalogo: EscolaridadFicha,
    detalle: "otroNivelEscolaridad",
  },
] as const;

/** Resuelve etiquetas exactas sin crear opciones ni equiparar nombres distintos. */
export async function resolverDemografiaFicha(
  manager: EntityManager,
  fichaId: string,
  contenido: Record<string, unknown>,
) {
  const [foto] = await manager.query<Array<Record<string, unknown>>>(
    `SELECT estado_civil_id::text AS "estadoCivilId", etnia_id::text AS "etniaId",
      ocupacion_id::text AS "ocupacionId", nivel_estudio_id::text AS "nivelEstudioId",
      etnia_otra AS "otraEtnia", ocupacion_otra AS "otraOcupacion", nivel_estudio_otro AS "otroNivelEscolaridad"
     FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=$1::bigint`,
    [fichaId],
  );
  for (const config of campos) {
    const etiqueta = contenido[config.etiqueta];
    const id = contenido[config.id];
    const tieneDetalle = config.detalle !== null && config.detalle in contenido;
    if (etiqueta === undefined && id === undefined && !tieneDetalle) continue;
    const repository = manager.getRepository(config.catalogo);
    const opcion =
      typeof etiqueta === "string"
        ? await repository.findOneBy({ nombre: etiqueta })
        : typeof id === "string" && /^\d+$/.test(id)
          ? await repository.findOneBy({ id })
          : tieneDetalle && foto?.[config.id]
            ? await repository.findOneBy({ id: String(foto[config.id]) })
            : null;
    if (
      !opcion ||
      (id !== undefined && id !== opcion.id) ||
      (etiqueta !== undefined && etiqueta !== opcion.nombre)
    )
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "Revisa la opción del catálogo demográfico.",
        [
          {
            campo: `datos-generales.${config.etiqueta}`,
            mensaje:
              "La etiqueta y el identificador deben corresponder a una opción existente.",
          },
        ],
      );
    contenido[config.id] = opcion.id;
    delete contenido[config.etiqueta];
    if (config.detalle) {
      const detalle = tieneDetalle
        ? contenido[config.detalle]
        : foto?.[config.detalle];
      if (opcion.esOtro && (typeof detalle !== "string" || !detalle.trim()))
        throw new ErrorPublicoException(
          400,
          "DATOS_INVALIDOS",
          "Especifica el detalle de Otra u Otros.",
          [
            {
              campo: `datos-generales.${config.detalle}`,
              mensaje: "Escribe el detalle de la opción seleccionada.",
            },
          ],
        );
      if (!opcion.esOtro && tieneDetalle && detalle !== "" && detalle !== null)
        throw new ErrorPublicoException(
          400,
          "DATOS_INVALIDOS",
          "El detalle requiere la opción Otra u Otros.",
        );
      // Al sustituir Otra no se conserva su detalle como descripción de otra opción.
      contenido[config.detalle] = opcion.esOtro
        ? (detalle as string).trim()
        : "";
    }
  }
}
