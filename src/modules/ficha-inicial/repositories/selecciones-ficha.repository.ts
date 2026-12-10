import { EntityManager } from "typeorm";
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
      seleccion.length > 1 ||
      seleccion.some((valor) => typeof valor !== "string")
    )
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "Selecciona una sola opción de catálogo válida.",
      );
    const catalogo = manager.getRepository(config.catalogo);
    const opcion = seleccion.length
      ? await catalogo.findOne({ where: { nombre: seleccion[0] } })
      : null;
    if (seleccion.length && !opcion)
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "La opción no existe en el catálogo.",
      );
    const repository = manager.getRepository(config.relacion);
    const actuales = await repository.find({ where: { fichaId } });
    for (const actual of actuales) {
      const activo = actual.opcionId === opcion?.id;
      if (actual.activo !== activo) {
        actual.activo = activo;
        await repository.save(actual);
      }
    }
    if (opcion && !actuales.some((actual) => actual.opcionId === opcion.id))
      await repository.save(
        repository.create({ fichaId, opcionId: opcion.id, activo: true }),
      );
    const descripcion = contenido[config.campoDetalle];
    if (
      opcion?.esOtro &&
      (typeof descripcion !== "string" || !descripcion.trim())
    )
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "Especifica el detalle de la categoría Otra.",
      );
    if (descripcion !== undefined && !opcion?.esOtro)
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
    if (opcion?.esOtro)
      await detalles.save(
        detalles.create({
          fichaId,
          opcionId: opcion.id,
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
