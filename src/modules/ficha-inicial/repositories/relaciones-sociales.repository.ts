import { EntityManager } from "typeorm";
import {
  AcompananteInicial,
  ParentescoAcompanante,
} from "../entities/relaciones-sociales.entity";
import { ErrorPublicoException } from "../../../common/errors/error-publico.exception";
import {
  DiscapacidadFoto,
  SocioeconomicaFicha,
  TipoDiscapacidadFicha,
  TipoSocioeconomicaFicha,
} from "../entities/relaciones-sociales.entity";

/** Escribe únicamente campos presentes y conserva los vínculos históricos. */
export async function guardarRelacionesSociales(
  manager: EntityManager,
  fichaId: string,
  secciones: Record<string, Record<string, unknown>>,
) {
  const identificacion = secciones.identificacion;
  if (
    identificacion &&
    ["personaAcompanante", "parentescoAcompanante", "cuiAcompanante"].some(
      (campo) => campo in identificacion,
    )
  ) {
    const { personaAcompanante, parentescoAcompanante, cuiAcompanante } =
      identificacion;
    const parentesco =
      parentescoAcompanante === undefined
        ? undefined
        : await manager
            .getRepository(ParentescoAcompanante)
            .findOne({ where: { nombre: String(parentescoAcompanante) } });
    if (parentescoAcompanante !== undefined && !parentesco)
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "El parentesco del acompañante no existe.",
      );
    const repository = manager.getRepository(AcompananteInicial);
    const actual = await repository.findOne({ where: { fichaId } });
    const valores = {
      ...(personaAcompanante !== undefined && {
        nombre: String(personaAcompanante),
      }),
      ...(cuiAcompanante !== undefined && { cui: String(cuiAcompanante) }),
      ...(parentesco && { parentesco: parentesco.codigo }),
    };
    await repository.save(
      actual
        ? Object.assign(actual, valores)
        : repository.create({ fichaId, ...valores }),
    );
    delete identificacion.personaAcompanante;
    delete identificacion.parentescoAcompanante;
    delete identificacion.cuiAcompanante;
  }
  for (const config of [
    {
      seccion: "datos-generales",
      campo: "situacionSocioeconomica",
      catalogo: TipoSocioeconomicaFicha,
      relacion: SocioeconomicaFicha,
      foto: false,
    },
    {
      seccion: "salud",
      campo: "tiposDiscapacidad",
      catalogo: TipoDiscapacidadFicha,
      relacion: DiscapacidadFoto,
      foto: true,
    },
  ]) {
    const contenido = secciones[config.seccion];
    if (!contenido || !(config.campo in contenido)) continue;
    const seleccion = contenido[config.campo];
    if (
      !Array.isArray(seleccion) ||
      seleccion.length > 1 ||
      seleccion.some((v) => typeof v !== "string")
    )
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "Selecciona una sola opción válida.",
      );
    const opcion = seleccion.length
      ? await manager
          .getRepository(config.catalogo)
          .findOne({ where: { nombre: seleccion[0] } })
      : null;
    if (seleccion.length && !opcion)
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "La opción no existe en el catálogo.",
      );
    let propietarioId = fichaId;
    if (config.foto) {
      const [foto] = await manager.query<Array<{ id: string }>>(
        `SELECT id::text FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=$1::bigint`,
        [fichaId],
      );
      if (!foto)
        throw new ErrorPublicoException(
          409,
          "RELACION_INCOMPATIBLE",
          "La ficha requiere una fotografía demográfica.",
        );
      propietarioId = foto.id;
    }
    const repository = manager.getRepository(config.relacion);
    const actuales = await repository.find({
      where: { propietarioId, activo: true },
    });
    for (const actual of actuales) {
      actual.activo = false;
      await repository.save(actual);
    }
    const detalle = contenido.otraDiscapacidad;
    if (
      config.foto &&
      detalle !== undefined &&
      opcion?.nombre !== "Otra discapacidad"
    )
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "El detalle requiere Otra discapacidad.",
      );
    if (opcion)
      await repository.save(
        repository.create({
          propietarioId,
          opcionId: opcion.id,
          activo: true,
          ...(config.foto && {
            detalle:
              typeof detalle === "string" ? detalle.trim() || null : null,
          }),
        }),
      );
    delete contenido[config.campo];
    if (config.foto) delete contenido.otraDiscapacidad;
  }
}

export async function leerRelacionesSociales(
  manager: EntityManager,
  fichaId: string,
) {
  const acompanante = await manager
    .getRepository(AcompananteInicial)
    .findOne({ where: { fichaId } });
  const parentesco = acompanante?.parentesco
    ? await manager
        .getRepository(ParentescoAcompanante)
        .findOneByOrFail({ codigo: acompanante.parentesco })
    : null;
  const [foto] = await manager.query<Array<{ id: string }>>(
    `SELECT id::text FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=$1::bigint`,
    [fichaId],
  );
  const sociales = await manager
    .getRepository(SocioeconomicaFicha)
    .find({
      where: { propietarioId: fichaId, activo: true },
      order: { id: "ASC" },
    });
  const discapacidades = foto
    ? await manager
        .getRepository(DiscapacidadFoto)
        .find({
          where: { propietarioId: foto.id, activo: true },
          order: { id: "ASC" },
        })
    : [];
  const nombres = await Promise.all(
    sociales.map(
      async (fila) =>
        (
          await manager
            .getRepository(TipoSocioeconomicaFicha)
            .findOneByOrFail({ id: fila.opcionId })
        ).nombre,
    ),
  );
  const tipos = await Promise.all(
    discapacidades.map(
      async (fila) =>
        (
          await manager
            .getRepository(TipoDiscapacidadFicha)
            .findOneByOrFail({ id: fila.opcionId })
        ).nombre,
    ),
  );
  return {
    identificacion: acompanante
      ? {
          personaAcompanante: acompanante.nombre,
          cuiAcompanante: acompanante.cui,
          parentescoAcompanante: parentesco?.nombre,
        }
      : {},
    "datos-generales": { situacionSocioeconomica: nombres },
    salud: {
      tiposDiscapacidad: tipos,
      ...(discapacidades.find((fila) => fila.detalle)?.detalle && {
        otraDiscapacidad: discapacidades.find((fila) => fila.detalle)!.detalle,
      }),
    },
  };
}
