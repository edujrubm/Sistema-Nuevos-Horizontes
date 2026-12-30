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

/** Vacía la fila auditada al retirar el acompañante y admite campos omitidos en borradores. */
async function guardarAcompanante(
  manager: EntityManager,
  fichaId: string,
  identificacion: Record<string, unknown>,
) {
  const { tieneAcompanante } = identificacion;
  if (tieneAcompanante !== undefined && typeof tieneAcompanante !== "boolean")
    throw new ErrorPublicoException(400, "DATOS_INVALIDOS", "Indica si hay una persona acompañante.", [
      { campo: "identificacion.tieneAcompanante", mensaje: "Selecciona si hay una persona acompañante." },
    ]);

  const texto = (campo: string) => {
    const valor = identificacion[campo];
    delete identificacion[campo];
    return typeof valor === "string" ? valor.trim() || undefined : valor;
  };
  const nombre = texto("personaAcompanante");
  const relacion = texto("parentescoAcompanante");
  const cui = texto("cuiAcompanante");
  const otro = texto("otroParentescoAcompanante");
  delete identificacion.tieneAcompanante;

  if (tieneAcompanante === false) {
    await manager.getRepository(AcompananteInicial).createQueryBuilder()
      .update()
      .set({ nombre: null, cui: null, parentesco: null, otroParentesco: null, personaRelacionadaId: null })
      .where("ficha_atencion_id = :fichaId", { fichaId })
      .andWhere("COALESCE(nombre, dpi, parentesco_codigo, otro_parentesco, persona_relacionada_id::text) IS NOT NULL")
      .execute();
    return;
  }
  if (nombre === undefined && relacion === undefined && cui === undefined && otro === undefined) return;

  const parentesco = relacion == null ? undefined : await manager
    .getRepository(ParentescoAcompanante).findOne({ where: { nombre: String(relacion) } });
  if (relacion != null && !parentesco)
    throw new ErrorPublicoException(400, "DATOS_INVALIDOS", "El parentesco del acompañante no existe.", [
      { campo: "identificacion.parentescoAcompanante", mensaje: "Indica un parentesco válido para la persona acompañante." },
    ]);

  const repository = manager.getRepository(AcompananteInicial);
  const actual = await repository.findOne({ where: { fichaId } });
  const codigoParentesco = parentesco?.codigo ?? actual?.parentesco;
  const detalle = otro ?? actual?.otroParentesco;
  if (codigoParentesco === "OTRO" && (typeof detalle !== "string" || !detalle.trim()))
    throw new ErrorPublicoException(400, "DATOS_INVALIDOS", "Especifica el otro parentesco.", [
      { campo: "identificacion.otroParentescoAcompanante", mensaje: "Describe el parentesco." },
    ]);
  const valores = {
    ...(nombre != null && { nombre: String(nombre) }),
    ...(cui != null && { cui: String(cui) }),
    ...(parentesco && { parentesco: parentesco.codigo }),
    ...(codigoParentesco === "OTRO" && typeof detalle === "string" && { otroParentesco: detalle.trim() }),
    ...(parentesco && parentesco.codigo !== "OTRO" && { otroParentesco: null }),
  };
  if (Object.keys(valores).length)
    await repository.save(actual ? Object.assign(actual, valores) : repository.create({ fichaId, ...valores }));
}

/** Escribe únicamente campos presentes y conserva los vínculos históricos. */
export async function guardarRelacionesSociales(
  manager: EntityManager,
  fichaId: string,
  secciones: Record<string, Record<string, unknown>>,
) {
  if (secciones.identificacion)
    await guardarAcompanante(manager, fichaId, secciones.identificacion);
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
    const sinDiscapacidad = config.foto && seleccion[0] === "Ninguna";
    const opcion = seleccion.length && !sinDiscapacidad
      ? await manager
          .getRepository(config.catalogo)
          .findOne({ where: { nombre: seleccion[0] } })
      : null;
    if (seleccion.length && !opcion && !sinDiscapacidad)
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
    if (config.foto) {
      await manager.query(
        "UPDATE new_horizons.ficha_atencion SET sin_discapacidad=$2 WHERE id_ficha_atencion=$1",
        [fichaId, seleccion.length ? sinDiscapacidad : null],
      );
      delete contenido.otraDiscapacidad;
    }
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
    identificacion: acompanante && (acompanante.nombre || acompanante.cui || acompanante.parentesco)
      ? {
          personaAcompanante: acompanante.nombre,
          cuiAcompanante: acompanante.cui,
          parentescoAcompanante: parentesco?.nombre,
          otroParentescoAcompanante: acompanante.otroParentesco,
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
