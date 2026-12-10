import { EntityManager, IsNull } from "typeorm";
import { FichaInicialEntity } from "../entities/ficha-inicial.entity";
import { ErrorPublicoException } from "../../../common/errors/error-publico.exception";
import {
  PersonaAgresora,
  AgresorFichaPerfil,
  AgresionFicha,
  RelacionAgresorFicha,
  ReferenciaFicha,
  ReferenciaInternaFicha,
  ReferenciaExternaFicha,
  OrigenReferenciaFicha,
} from "../entities/agresores-referencias.entity";

function invalido(mensaje: string): never {
  throw new ErrorPublicoException(400, "DATOS_INVALIDOS", mensaje);
}

/** Conserva las identidades compartidas; la captura vive en la fotografía de esta ficha. */
export async function guardarAgresor(
  manager: EntityManager,
  fichaId: string,
  contenido: Record<string, unknown>,
) {
  if (!Object.keys(contenido).length) return;
  const relaciones = manager.getRepository(AgresionFicha);
  const actuales = await relaciones.find({ where: { fichaId, activo: true } });
  if (actuales.length > 1)
    invalido(
      "La ficha contiene varios agresores; se requiere identificar el vínculo a corregir.",
    );
  let actual = actuales[0];
  const parentesco =
    contenido.relacionParentesco === undefined
      ? null
      : await manager.getRepository(RelacionAgresorFicha).findOne({
          where: {
            nombre: String(contenido.relacionParentesco),
            activo: true,
          },
        });
  if (contenido.relacionParentesco !== undefined && !parentesco)
    invalido("La relación del agresor no existe en el catálogo.");
  if (!actual) {
    if (typeof contenido.nombre !== "string" || !contenido.nombre.trim())
      invalido("Escribe el nombre de la persona agresora.");
    const personas = manager.getRepository(PersonaAgresora);
    const cui =
      typeof contenido.cuiPasaporte === "string" &&
      contenido.cuiPasaporte.trim()
        ? contenido.cuiPasaporte.trim()
        : null;
    const tipo =
      typeof contenido.tipoDocumento === "string"
        ? contenido.tipoDocumento
        : null;
    let persona = null;
    if (cui && tipo === "DPI_CUI") {
      await manager.query(
        "SELECT pg_advisory_xact_lock(hashtextextended($1,0))",
        [cui],
      );
      persona = await personas.findOne({
        where: [
          { cui, tipoDocumento: "DPI_CUI" },
          { cui, tipoDocumento: IsNull() },
        ],
      });
      if (persona && persona.nombre !== contenido.nombre.trim())
        invalido(
          "El documento corresponde a una identidad con otro nombre; revisa la selección.",
        );
    }
    if (!persona)
      persona = await personas.save(
        personas.create({
          nombre: contenido.nombre.trim(),
          cui,
          tipoDocumento: tipo,
          otroTipoDocumento:
            typeof contenido.otroTipoDocumento === "string"
              ? contenido.otroTipoDocumento
              : null,
          telefono:
            typeof contenido.telefono === "string" ? contenido.telefono : null,
          direccion:
            typeof contenido.direccion === "string"
              ? contenido.direccion
              : null,
        }),
      );
    const perfiles = manager.getRepository(AgresorFichaPerfil);
    const perfil =
      (await perfiles.findOne({ where: { personaId: persona.id } })) ??
      (await perfiles.save(perfiles.create({ personaId: persona.id })));
    actual = relaciones.create({ fichaId, agresorId: perfil.id, activo: true });
  }
  const mapa = {
    nombre: "nombre",
    tipoDocumento: "tipoDocumento",
    cuiPasaporte: "documento",
    otroTipoDocumento: "otroTipoDocumento",
    edad: "edad",
    ocupacion: "ocupacion",
    lugarTrabajo: "lugarTrabajo",
    ingresoMensual: "ingresoMensual",
    conocimientoViolenciaSexual: "conocimiento",
    telefono: "telefono",
    direccion: "direccion",
    horarioInicio: "horarioInicio",
    horarioFin: "horarioFin",
  } as const;
  for (const [campo, destino] of Object.entries(mapa))
    if (campo in contenido)
      Object.assign(actual, { [destino]: contenido[campo] });
  if (parentesco) {
    actual.relacionId = parentesco.id;
    if (parentesco.codigo !== "OTRA") actual.detalleOtraRelacion = null;
  }
  await relaciones.save(actual);
  for (const campo of [...Object.keys(mapa), "relacionParentesco"])
    delete contenido[campo];
}

export async function guardarReferencias(
  manager: EntityManager,
  fichaId: string,
  secciones: Record<string, Record<string, unknown>>,
) {
  const origen = secciones.referencias?.origen;
  if (origen !== undefined) {
    const opcion = await manager
      .getRepository(OrigenReferenciaFicha)
      .findOne({ where: { nombre: String(origen), activo: true } });
    if (!opcion) invalido("El origen de referencia no existe en el catálogo.");
    await manager
      .getRepository(FichaInicialEntity)
      .update({ id: fichaId }, { origenReferenciaId: opcion.id });
    delete secciones.referencias.origen;
  }
  for (const config of [
    {
      seccion: "referencias",
      campo: "referenciasInternas",
      tipo: "INTERNA",
      catalogo: ReferenciaInternaFicha,
    },
    {
      seccion: "apoyo-recibido",
      campo: "externas",
      tipo: "EXTERNA",
      catalogo: ReferenciaExternaFicha,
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
      invalido("Selecciona una sola referencia válida.");
    const opcion = seleccion.length
      ? await manager
          .getRepository(config.catalogo)
          .findOne({ where: { nombre: seleccion[0] } })
      : null;
    if (seleccion.length && !opcion)
      invalido("La referencia no existe en el catálogo.");
    const repository = manager.getRepository(ReferenciaFicha);
    const actuales = await repository.find({
      where: { fichaId, tipo: config.tipo, activo: true },
    });
    const idCampo = config.tipo === "INTERNA" ? "internaId" : "externaId";
    for (const actual of actuales)
      if (actual[idCampo] !== opcion?.id) {
        actual.activo = false;
        await repository.save(actual);
      }
    if (opcion && !actuales.some((actual) => actual[idCampo] === opcion.id))
      await repository.save(
        repository.create({
          fichaId,
          tipo: config.tipo,
          internaId: config.tipo === "INTERNA" ? opcion.id : null,
          externaId: config.tipo === "EXTERNA" ? opcion.id : null,
          destino: opcion.nombre,
          activo: true,
        }),
      );
    if (config.tipo === "EXTERNA")
      await manager
        .getRepository(FichaInicialEntity)
        .update({ id: fichaId }, { sinReferenciaExterna: !seleccion.length });
    delete contenido[config.campo];
  }
}

export async function leerAgresoresReferencias(
  manager: EntityManager,
  fichaId: string,
) {
  const agresores = await manager
    .getRepository(AgresionFicha)
    .find({ where: { fichaId, activo: true }, order: { agresorId: "ASC" } });
  if (agresores.length > 1)
    throw new ErrorPublicoException(
      409,
      "RELACION_INCOMPATIBLE",
      "La ficha contiene varios vínculos; el contrato de captura individual requiere revisión.",
    );
  const fotos = [];
  for (const a of agresores) {
    const relacion = a.relacionId
      ? await manager
          .getRepository(RelacionAgresorFicha)
          .findOneByOrFail({ id: a.relacionId })
      : null;
    fotos.push({
      nombre: a.nombre,
      tipoDocumento: a.tipoDocumento,
      cuiPasaporte: a.documento,
      otroTipoDocumento: a.otroTipoDocumento,
      edad: a.edad,
      ocupacion: a.ocupacion,
      lugarTrabajo: a.lugarTrabajo,
      ingresoMensual: a.ingresoMensual,
      conocimientoViolenciaSexual: a.conocimiento,
      telefono: a.telefono,
      direccion: a.direccion,
      horarioInicio: a.horarioInicio,
      horarioFin: a.horarioFin,
      relacionParentesco: relacion?.nombre,
    });
  }
  const referencias = await manager
    .getRepository(ReferenciaFicha)
    .find({ where: { fichaId, activo: true }, order: { id: "ASC" } });
  const [origen] = await manager.query<Array<{ nombre: string }>>(
    `SELECT o.nombre FROM new_horizons.ficha_atencion f JOIN new_horizons.origen_referencia o ON o.origen_referencia_id=f.origen_referencia_id WHERE f.id_ficha_atencion=$1::bigint`,
    [fichaId],
  );
  return {
    agresores: fotos.length === 1 ? fotos[0] : {},
    referencias: {
      ...(origen && { origen: origen.nombre }),
      referenciasInternas: referencias
        .filter((r) => r.tipo === "INTERNA")
        .map((r) => r.destino),
    },
    "apoyo-recibido": {
      externas: referencias
        .filter((r) => r.tipo === "EXTERNA")
        .map((r) => r.destino),
    },
  };
}
