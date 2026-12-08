import { EntityManager } from "typeorm";
import { ErrorPublicoException } from "../../../common/errors/error-publico.exception";
import { DuracionAgresionFicha } from "../entities/demografia-ficha.entity";
import {
  AgresionFicha,
  RelacionAgresorFicha,
} from "../entities/agresores-referencias.entity";

function invalido(campo: string, mensaje: string): never {
  throw new ErrorPublicoException(
    400,
    "DATOS_INVALIDOS",
    "Revisa los datos de riesgo.",
    [{ campo: `situaciones-riesgo.${campo}`, mensaje }],
  );
}

/** El vínculo de riesgo describe a la persona ya capturada; no crea identidades anónimas. */
export async function guardarRiesgoFicha(
  manager: EntityManager,
  fichaId: string,
  contenido: Record<string, unknown>,
) {
  if ("tiempoAgresion" in contenido || "otroPeriodo" in contenido) {
    const [actual] = await manager.query<
      Array<{ duracionId: string | null; detalle: string | null }>
    >(
      `SELECT duracion_agresion_id::text AS "duracionId", detalle_otra_duracion_agresion AS detalle FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=$1::bigint`,
      [fichaId],
    );
    const catalogo = manager.getRepository(DuracionAgresionFicha);
    const valor = contenido.tiempoAgresion;
    const opcion =
      valor === undefined && actual?.duracionId
        ? await catalogo.findOneBy({ id: actual.duracionId })
        : typeof valor === "string" && valor !== ""
          ? await catalogo.findOneBy({ nombre: valor })
          : null;
    if (valor !== undefined && valor !== "" && !opcion)
      invalido(
        "tiempoAgresion",
        "Selecciona un período existente en el catálogo.",
      );
    const detalle =
      "otroPeriodo" in contenido ? contenido.otroPeriodo : actual?.detalle;
    if (
      opcion?.nombre === "Otro" &&
      (typeof detalle !== "string" || !detalle.trim())
    )
      invalido("otroPeriodo", "Especifica el otro período.");
    if (
      opcion?.nombre !== "Otro" &&
      "otroPeriodo" in contenido &&
      detalle !== "" &&
      detalle !== null
    )
      invalido("otroPeriodo", "El detalle requiere seleccionar Otro.");
    await manager.query(
      `UPDATE new_horizons.ficha_atencion SET duracion_agresion_id=$2::bigint, detalle_otra_duracion_agresion=$3 WHERE id_ficha_atencion=$1::bigint`,
      [
        fichaId,
        opcion?.id ?? null,
        opcion?.nombre === "Otro" ? (detalle as string).trim() : null,
      ],
    );
    delete contenido.tiempoAgresion;
    delete contenido.otroPeriodo;
  }
  if (
    !("vinculosAgresores" in contenido) &&
    !("otroVinculoAgresor" in contenido)
  )
    return;
  const relaciones = manager.getRepository(AgresionFicha);
  const actuales = await relaciones.find({ where: { fichaId, activo: true } });
  if (actuales.length !== 1)
    invalido(
      "vinculosAgresores",
      "Primero identifica una persona agresora en Familia; no se puede elegir un vínculo sin identificarla.",
    );
  const actual = actuales[0];
  const valores = contenido.vinculosAgresores;
  if (
    valores !== undefined &&
    (!Array.isArray(valores) ||
      valores.length > 1 ||
      valores.some((v) => typeof v !== "string"))
  )
    invalido("vinculosAgresores", "Selecciona un solo vínculo válido.");
  const catalogo = manager.getRepository(RelacionAgresorFicha);
  const opcion =
    valores === undefined && actual.relacionId
      ? await catalogo.findOneBy({ id: actual.relacionId })
      : Array.isArray(valores) && valores.length
        ? await catalogo.findOneBy({ nombre: valores[0], activo: true })
        : null;
  if (Array.isArray(valores) && valores.length && !opcion)
    invalido("vinculosAgresores", "El vínculo no existe en el catálogo.");
  const detalle =
    "otroVinculoAgresor" in contenido
      ? contenido.otroVinculoAgresor
      : actual.detalleOtraRelacion;
  if (
    opcion?.codigo === "OTRA" &&
    (typeof detalle !== "string" || !detalle.trim())
  )
    invalido("otroVinculoAgresor", "Especifica la otra relación.");
  if (
    opcion?.codigo !== "OTRA" &&
    "otroVinculoAgresor" in contenido &&
    detalle !== "" &&
    detalle !== null
  )
    invalido(
      "otroVinculoAgresor",
      "El detalle requiere seleccionar Otra relación.",
    );
  actual.relacionId = opcion?.id ?? null;
  actual.detalleOtraRelacion =
    opcion?.codigo === "OTRA" ? (detalle as string).trim() : null;
  await relaciones.save(actual);
  delete contenido.vinculosAgresores;
  delete contenido.otroVinculoAgresor;
}

/** Proyección por joins para reconstruir período, vínculo y detalles desde sus dueños. */
export async function leerRiesgoFicha(manager: EntityManager, fichaId: string) {
  const [periodo] = await manager.query<
    Array<{ tiempoAgresion: string | null; otroPeriodo: string | null }>
  >(
    `SELECT d.nombre AS "tiempoAgresion", f.detalle_otra_duracion_agresion AS "otroPeriodo" FROM new_horizons.ficha_atencion f LEFT JOIN new_horizons.duracion_agresion d ON d.duracion_agresion_id=f.duracion_agresion_id WHERE f.id_ficha_atencion=$1::bigint`,
    [fichaId],
  );
  const vinculos = await manager.query<
    Array<{ nombre: string; detalle: string | null }>
  >(
    `SELECT r.nombre, a.detalle_otra_relacion AS detalle FROM new_horizons.agresores_ficha_atencion a JOIN new_horizons.relacion_agresor r ON r.relacion_agresor_id=a.relacion_agresor_id WHERE a.ficha_atencion_id=$1::bigint AND a.activo ORDER BY a.id_agresor`,
    [fichaId],
  );
  return {
    ...periodo,
    vinculosAgresores: vinculos.map((v) => v.nombre),
    otroVinculoAgresor: vinculos[0]?.detalle,
  };
}
