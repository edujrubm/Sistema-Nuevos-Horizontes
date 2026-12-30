import { EntityManager } from "typeorm";
import { ErrorPublicoException } from "../../../common/errors/error-publico.exception";
import { MotivoConsultaEntity } from "../entities/motivo-consulta.entity";
import { MotivoConsultaFichaEntity } from "../entities/motivo-consulta-ficha.entity";

/** Reemplaza la selección vigente sin eliminar registros anteriores ni auditoría. */
export async function guardarMotivoConsulta(
  manager: EntityManager,
  fichaId: string,
  seleccion: unknown,
  otroMotivo?: unknown,
) {
  if (
    !Array.isArray(seleccion) ||
    seleccion.length > 1 ||
    seleccion.some((valor) => typeof valor !== "string")
  )
    throw new ErrorPublicoException(
      400,
      "DATOS_INVALIDOS",
      "Selecciona un motivo de consulta válido.",
    );
  const catalogo = manager.getRepository(MotivoConsultaEntity);
  const relaciones = manager.getRepository(MotivoConsultaFichaEntity);
  const motivo = seleccion.length
    ? await catalogo.findOne({ where: { nombre: seleccion[0], activo: true } })
    : null;
  if (seleccion.length && !motivo)
    throw new ErrorPublicoException(
      400,
      "DATOS_INVALIDOS",
      "El motivo de consulta no está disponible.",
    );
  const actuales = await relaciones.find({ where: { fichaId, activo: true } });
  const coincidencia = actuales.find((actual) => actual.motivoId === motivo?.id);
  const detalle = otroMotivo ?? coincidencia?.otroMotivo;
  if (motivo?.nombre === "Otro" && (typeof detalle !== "string" || !detalle.trim()))
    throw new ErrorPublicoException(
      400, "DATOS_INVALIDOS", "Especifica el otro motivo de consulta.",
      [{ campo: "motivo-consulta.otroMotivo", mensaje: "Escribe el motivo de consulta." }],
    );
  const texto = motivo?.nombre === "Otro" && typeof detalle === "string" ? detalle.trim() : null;
  for (const actual of actuales)
    if (actual.motivoId !== motivo?.id) {
      actual.activo = false;
      await relaciones.save(actual);
    }
  if (motivo && !coincidencia)
    await relaciones.save(
      relaciones.create({ fichaId, motivoId: motivo.id, activo: true, otroMotivo: texto }),
    );
  if (coincidencia && coincidencia.otroMotivo !== texto) {
    coincidencia.otroMotivo = texto;
    await relaciones.save(coincidencia);
  }
}

/** Devuelve la selección vigente mediante una proyección parametrizada. */
export async function leerMotivosConsulta(
  manager: EntityManager,
  fichaId: string,
) {
  const filas = await manager.query<Array<{ nombre: string; otroMotivo: string | null }>>(
    `SELECT c.nombre, r.otro_motivo AS "otroMotivo" FROM new_horizons.ficha_atencion_motivo_consulta r
     JOIN new_horizons.motivo_consulta c ON c.motivo_consulta_id=r.motivo_consulta_id
     WHERE r.ficha_atencion_id=$1::bigint AND r.activo ORDER BY r.id`,
    [fichaId],
  );
  return { seleccion: filas.map((fila) => fila.nombre), otroMotivo: filas.find((fila) => fila.otroMotivo)?.otroMotivo };
}
