import type { EntityManager } from "typeorm";
import { ErrorApi } from "../../../common/errors/error-api";

type Secciones = Record<string, Record<string, unknown>>;

const LISTAS = [
  ["motivo-consulta", "seleccion", "motivo_consulta"],
  ["datos-generales", "situacionSocioeconomica", "situacion_socioeconomica"],
] as const;

const CAMPOS = [
  ["identificacion", "idiomaAtencion", "idioma_atencion"],
  ["identificacion", "estadoMigratorio", "estado_migratorio"],
  ["referencias", "origen", "origen_referencia"],
] as const;

export async function guardarSeccionesCatalogadas(manager: EntityManager, id: string, secciones: Secciones) {
  for (const [seccion, campo, tabla] of LISTAS) {
    const contenido = secciones[seccion];
    if (!contenido || !Object.hasOwn(contenido, campo)) continue;
    const valor = contenido[campo];
    if (!Array.isArray(valor) || valor.some(item => typeof item !== "string")) {
      throw new ErrorApi("DATOS_INVALIDOS", [{ campo: `${seccion}.${campo}`, mensaje: "Selecciona valores del catálogo." }]);
    }
    const opciones = [...new Set(valor.map(item => item.trim().toLowerCase()))];
    const clave = `${tabla}_id`;
    const catalogo = await manager.query<Array<{ id: string }>>(
      `SELECT ${clave}::text AS id FROM new_horizons.${tabla}
       WHERE activo AND lower(btrim(nombre))=ANY($1::text[])`, [opciones],
    );
    if (catalogo.length !== opciones.length)
      throw new ErrorApi("DATOS_INVALIDOS", [{ campo: `${seccion}.${campo}`, mensaje: "Selecciona valores vigentes del catálogo." }]);
    const ids = catalogo.map(item => item.id);
    await manager.query(
      `UPDATE new_horizons.ficha_atencion_${tabla} SET activo=false
       WHERE ficha_atencion_id=$1::bigint AND activo AND NOT(${clave}=ANY($2::bigint[]))`, [id, ids],
    );
    await manager.query(
      `INSERT INTO new_horizons.ficha_atencion_${tabla}(ficha_atencion_id,${clave})
       SELECT $1::bigint, opcion FROM unnest($2::bigint[]) AS opcion
       ON CONFLICT (ficha_atencion_id,${clave}) WHERE activo DO NOTHING`, [id, ids],
    );
    delete contenido[campo];
  }

  for (const [seccion, campo, tabla] of CAMPOS) {
    const contenido = secciones[seccion];
    if (!contenido || !Object.hasOwn(contenido, campo)) continue;
    const valor = contenido[campo];
    let opcion: string | null = null;
    const clave = `${tabla}_id`;
    if (valor !== null && valor !== "") {
      const [fila] = await manager.query<Array<{ id: string }>>(
        `SELECT ${clave}::text AS id FROM new_horizons.${tabla}
         WHERE activo AND lower(btrim(nombre))=lower(btrim($1))`,
        [typeof valor === "string" ? valor : null],
      );
      if (!fila) throw new ErrorApi("DATOS_INVALIDOS", [
        { campo: `${seccion}.${campo}`, mensaje: "Selecciona un valor vigente del catálogo." },
      ]);
      opcion = fila.id;
    }
    await manager.query(
      `UPDATE new_horizons.ficha_atencion SET ${clave}=$2::bigint
       WHERE id_ficha_atencion=$1::bigint AND ${clave} IS DISTINCT FROM $2::bigint`, [id, opcion],
    );
    delete contenido[campo];
  }
}

export async function leerSeccionesCatalogadas(manager: EntityManager, id: string): Promise<Secciones> {
  const secciones: Secciones = {};
  for (const [seccion, campo, tabla] of LISTAS) {
    const clave = `${tabla}_id`;
    const filas = await manager.query<Array<{ nombre: string }>>(
      `SELECT c.nombre FROM new_horizons.ficha_atencion_${tabla} f
       JOIN new_horizons.${tabla} c USING (${clave})
       WHERE f.ficha_atencion_id=$1::bigint AND f.activo ORDER BY c.orden`, [id],
    );
    if (filas.length) (secciones[seccion] ??= {})[campo] = filas.map(fila => fila.nombre);
  }
  for (const [seccion, campo, tabla] of CAMPOS) {
    const [fila] = await manager.query<Array<{ nombre: string }>>(
      `SELECT c.nombre FROM new_horizons.ficha_atencion f
       JOIN new_horizons.${tabla} c USING (${tabla}_id)
       WHERE f.id_ficha_atencion=$1::bigint`, [id],
    );
    if (fila) (secciones[seccion] ??= {})[campo] = fila.nombre;
  }
  return secciones;
}
