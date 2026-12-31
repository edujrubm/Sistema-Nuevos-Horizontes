import { EntityManager, In, IsNull } from "typeorm";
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
  const { edad, ingresoMensual } = contenido;
  if (
    edad != null &&
    (!/^\d{1,3}$/.test(String(edad)) || Number(edad) > 100)
  )
    throw new ErrorPublicoException(400, "DATOS_INVALIDOS", "Revisa la edad.", [
      { campo: "agresores.edad", mensaje: "Ingresa una edad entera entre 0 y 100." },
    ]);
  if (
    ingresoMensual != null &&
    (typeof ingresoMensual !== "string" && typeof ingresoMensual !== "number" ||
      !/^0*\d{1,10}(?:\.\d{1,2})?$/.test(String(ingresoMensual)))
  )
    throw new ErrorPublicoException(400, "DATOS_INVALIDOS", "Revisa el ingreso mensual.", [
      { campo: "agresores.ingresoMensual", mensaje: "Ingresa hasta 10 dígitos enteros y dos decimales, sin moneda ni separadores de miles." },
    ]);
  const relaciones = manager.getRepository(AgresionFicha);
  const actuales = await relaciones.find({ where: { fichaId, activo: true } });
  if (actuales.length > 1)
    invalido(
      "La ficha contiene varios agresores; se requiere identificar el vínculo a corregir.",
    );
  let actual = actuales[0];
  if (contenido.tipoDocumento === "SIN_DOCUMENTO") {
    contenido.cuiPasaporte = null;
    contenido.otroTipoDocumento = null;
  }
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
          tipoDocumento: tipo === "SIN_DOCUMENTO" ? null : tipo,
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
    else {
      const detalle = contenido.otraRelacionParentesco ?? actual.detalleOtraRelacion;
      if (typeof detalle !== "string" || !detalle.trim())
        throw new ErrorPublicoException(400, "DATOS_INVALIDOS", "Especifica la otra relación.", [
          { campo: "agresores.otraRelacionParentesco", mensaje: "Describe el parentesco." },
        ]);
      actual.detalleOtraRelacion = detalle.trim();
    }
  }
  await relaciones.save(actual);
  for (const campo of [...Object.keys(mapa), "relacionParentesco", "otraRelacionParentesco"])
    delete contenido[campo];
}

function referenciaInvalida(campo: string, mensaje: string): never {
  throw new ErrorPublicoException(400, "DATOS_INVALIDOS", mensaje, [{ campo, mensaje }]);
}

export async function guardarReferencias(
  manager: EntityManager,
  fichaId: string,
  secciones: Record<string, Record<string, unknown>>,
) {
  const referencias = secciones.referencias;
  if (referencias && ("origenes" in referencias || "origen" in referencias)) {
    const tieneOrigenes = "origenes" in referencias;
    const campo = tieneOrigenes ? "referencias.origenes" : "referencias.origen";
    const valor = tieneOrigenes ? referencias.origenes : referencias.origen;
    const entradas = Array.isArray(valor) ? valor : [valor];
    if (!entradas.length || entradas.some((value) =>
      typeof value !== "string" || !value.trim() || value.trim().toLowerCase() === "seleccionar"))
      referenciaInvalida(campo, "Selecciona la institución o el medio que refirió.");
    const nombres = [...new Set(entradas.map((value: string) => {
      const nombre = value.trim().toLowerCase();
      return nombre === "juzgados de femicidio" ? "juzgados de femicidios" : nombre;
    }))];
    const origenes = await manager.query<Array<{ id: string; nombre: string; codigo: string }>>(
      `SELECT origen_referencia_id::text AS id, lower(nombre) AS nombre, codigo
       FROM new_horizons.origen_referencia WHERE activo AND lower(nombre)=ANY($1::text[])`,
      [nombres],
    );
    const ids = new Map(origenes.map(({ id, nombre }) => [nombre, id]));
    if (ids.size !== nombres.length)
      referenciaInvalida(campo, "El origen de referencia no existe en el catálogo.");
    const otroSeleccionado = origenes.some(({ codigo }) => codigo === "OTRO");
    const detalle = referencias.otroOrigen;
    if (otroSeleccionado && (typeof detalle !== "string" || !detalle.trim()))
      referenciaInvalida("referencias.otroOrigen", "Especifica la otra institución o medio que refirió.");
    const idsOrdenados = nombres.map((nombre) => ids.get(nombre));
    await manager.query(
      `UPDATE new_horizons.ficha_atencion
         SET origen_referencia_id=$2, origenes_referencia_ids=$3::bigint[], otro_origen_referencia=$4
       WHERE id_ficha_atencion=$1`,
      [fichaId, idsOrdenados[0], idsOrdenados,
       otroSeleccionado && typeof detalle === "string" ? detalle.trim() : null],
    );
    delete referencias.origen;
    delete referencias.origenes;
    delete referencias.otroOrigen;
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
  ] as const) {
    const contenido = secciones[config.seccion];
    if (!contenido || !(config.campo in contenido)) continue;
    const campo = `${config.seccion}.${config.campo}`;
    const seleccion = contenido[config.campo];
    if (!Array.isArray(seleccion) || seleccion.some((v) => typeof v !== "string" || !v.trim()))
      referenciaInvalida(campo, "Selecciona las referencias del catálogo.");
    const esExterna = config.tipo === "EXTERNA";
    const incluyeOtra = esExterna && seleccion.includes("Otra");
    const detalle = contenido.otraExterna;
    if (incluyeOtra && (typeof detalle !== "string" || !detalle.trim()))
      referenciaInvalida("apoyo-recibido.otraExterna", "Especifica la otra referencia externa.");
    const otroDestino = incluyeOtra && typeof detalle === "string" ? detalle.trim() : null;
    const nombres = [...new Set(seleccion.filter((nombre) => !esExterna || nombre !== "Otra"))];
    const opciones = nombres.length
      ? await manager.getRepository(config.catalogo).find({ where: { nombre: In(nombres) } })
      : [];
    if (opciones.length !== nombres.length)
      referenciaInvalida(campo, "La referencia no existe en el catálogo.");
    const ids = new Set(opciones.map(({ id }) => id));
    const repository = manager.getRepository(ReferenciaFicha);
    const actuales = await repository.find({ where: { fichaId, tipo: config.tipo, activo: true } });
    const idCampo = esExterna ? "externaId" : "internaId";
    for (const actual of actuales) {
      const id = actual[idCampo];
      if (id ? !ids.has(id) : actual.destino !== otroDestino) {
        actual.activo = false;
        await repository.save(actual);
      }
    }
    for (const opcion of opciones)
      if (!actuales.some((actual) => actual[idCampo] === opcion.id))
        await repository.save(repository.create({
          fichaId, tipo: config.tipo,
          internaId: esExterna ? null : opcion.id,
          externaId: esExterna ? opcion.id : null,
          destino: opcion.nombre, activo: true,
        }));
    if (otroDestino && !actuales.some((actual) => !actual.externaId && actual.destino === otroDestino))
      await repository.save(repository.create({
        fichaId, tipo: "EXTERNA", internaId: null, externaId: null, destino: otroDestino, activo: true,
      }));
    if (esExterna) {
      await manager.getRepository(FichaInicialEntity)
        .update({ id: fichaId }, { sinReferenciaExterna: !seleccion.length });
      delete contenido.otraExterna;
    }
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
      otraRelacionParentesco: relacion?.codigo === "OTRA" ? a.detalleOtraRelacion : undefined,
    });
  }
  const referencias = await manager
    .getRepository(ReferenciaFicha)
    .find({ where: { fichaId, activo: true }, order: { id: "ASC" } });
  const origenes = await manager.query<Array<{ nombre: string; detalle: string | null }>>(
    `SELECT o.nombre, f.otro_origen_referencia AS detalle
     FROM new_horizons.ficha_atencion f
     CROSS JOIN LATERAL unnest(COALESCE(f.origenes_referencia_ids, ARRAY[f.origen_referencia_id]))
       WITH ORDINALITY AS seleccion(id,posicion)
     JOIN new_horizons.origen_referencia o ON o.origen_referencia_id=seleccion.id
     WHERE f.id_ficha_atencion=$1::bigint ORDER BY seleccion.posicion`,
    [fichaId],
  );
  const externas = referencias.filter(({ tipo }) => tipo === "EXTERNA");
  return {
    agresores: fotos.length === 1 ? fotos[0] : {},
    referencias: {
      ...(origenes.length > 0 && { origen: origenes[0].nombre, otroOrigen: origenes[0].detalle }),
      origenes: origenes.map(({ nombre }) => nombre),
      referenciasInternas: referencias.filter(({ tipo }) => tipo === "INTERNA").map(({ destino }) => destino),
    },
    "apoyo-recibido": {
      externas: [...new Set(externas.map(({ externaId, destino }) => externaId ? destino : "Otra"))],
      otraExterna: externas.find(({ externaId }) => !externaId)?.destino,
    },
  };
}
