import { EntityManager, In } from "typeorm";
import { ErrorPublicoException } from "../../../common/errors/error-publico.exception";
import {
  ViolenciaFicha,
  ObjetoFicha,
  RiesgoFicha,
  TipoViolencia,
  TipoObjeto,
  TipoRiesgo,
  ViolenciaOtra,
  ObjetoOtro,
  RiesgoOtro,
} from "../entities/selecciones-ficha.entity";

const relaciones = {
  "tipos-violencia": {
    relacion: ViolenciaFicha,
    catalogo: TipoViolencia,
    campo: "seleccion",
    detalle: ViolenciaOtra,
    campoDetalle: "otra",
  },
  "objetos-agresion": {
    relacion: ObjetoFicha,
    catalogo: TipoObjeto,
    campo: "seleccion",
    detalle: ObjetoOtro,
    campoDetalle: "otra",
  },
  "situaciones-riesgo": {
    relacion: RiesgoFicha,
    catalogo: TipoRiesgo,
    campo: "factores",
    detalle: RiesgoOtro,
    campoDetalle: "otraSituacion",
  },
} as const;

/** Sustituye la selección actual manteniendo los vínculos históricos auditados. */
export async function guardarSeleccionesFicha(
  manager: EntityManager,
  fichaId: string,
  secciones: Record<string, Record<string, unknown>>,
) {
  for (const [seccion, config] of Object.entries(relaciones)) {
    const contenido = secciones[seccion];
    if (!contenido || !(config.campo in contenido)) continue;
    const seleccion = contenido[config.campo];
    if (
      !Array.isArray(seleccion) ||
      (seccion === "situaciones-riesgo" && seleccion.length > 1) ||
      seleccion.some((valor) => typeof valor !== "string")
    )
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "Revisa las opciones del catálogo.",
      );
    const catalogo = manager.getRepository(config.catalogo);
    const nombres = [...new Set(seleccion)] as string[];
    const opciones = nombres.length
      ? await catalogo.find({ where: { nombre: In(nombres) } })
      : [];
    if (opciones.length !== nombres.length)
      throw new ErrorPublicoException(
        400, "DATOS_INVALIDOS", "La opción no existe en el catálogo.",
        [{ campo: `${seccion}.${config.campo}`, mensaje: "Selecciona una opción del catálogo." }],
      );
    const ids = new Set(opciones.map(({ id }) => id));
    const otro = opciones.find(({ esOtro }) => esOtro);
    const repository = manager.getRepository(config.relacion);
    const actuales = await repository.find({ where: { fichaId } });
    for (const actual of actuales) {
      const activo = ids.has(actual.opcionId);
      if (actual.activo !== activo) {
        actual.activo = activo;
        await repository.save(actual);
      }
    }
    for (const opcion of opciones)
      if (!actuales.some((actual) => actual.opcionId === opcion.id))
        await repository.save(
          repository.create({ fichaId, opcionId: opcion.id, activo: true }),
        );
    const descripcion = contenido[config.campoDetalle];
    if (
      otro &&
      (typeof descripcion !== "string" || !descripcion.trim())
    )
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "Especifica el detalle de la categoría Otra.",
      );
    if (descripcion !== undefined && !otro)
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "El detalle requiere seleccionar la categoría Otra.",
      );
    const detalles = manager.getRepository(config.detalle);
    const previos = await detalles.find({ where: { fichaId, activo: true } });
    for (const previo of previos) {
      previo.activo = false;
      await detalles.save(previo);
    }
    if (otro)
      await detalles.save(
        detalles.create({
          fichaId,
          opcionId: otro.id,
          descripcion: (descripcion as string).trim(),
          activo: true,
        }),
      );
    delete contenido[config.campo];
    delete contenido[config.campoDetalle];
  }
}

export async function leerSeleccionesFicha(
  manager: EntityManager,
  fichaId: string,
) {
  const resultado: Record<string, Record<string, unknown>> = {};
  for (const [seccion, config] of Object.entries(relaciones)) {
    const filas = await manager
      .getRepository(config.relacion)
      .find({ where: { fichaId, activo: true }, order: { opcionId: "ASC" } });
    const seleccion: string[] = [];
    for (const fila of filas) {
      const opcion = await manager
        .getRepository(config.catalogo)
        .findOneByOrFail({ id: fila.opcionId });
      seleccion.push(opcion.nombre);
    }
    resultado[seccion] = { [config.campo]: seleccion };
    const detalles = await manager
      .getRepository(config.detalle)
      .find({ where: { fichaId, activo: true }, order: { id: "ASC" } });
    if (detalles.length)
      resultado[seccion][config.campoDetalle] = detalles[0].descripcion;
  }
  return resultado;
}
