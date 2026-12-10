import pg from "pg";
import { ErrorLaboratorio } from "./cliente.mjs";

/** Lee únicamente identificadores y estados del caso sembrado, como referencia independiente del HTTP. */
export async function leerFixtureCoordinacion(
  laboratorio,
  rol,
  incluirControl = false,
) {
  const { base, host, beneficiariaId } = laboratorio;
  const conexion = new pg.Client({
    host,
    database: base,
    port: Number(process.env.DATABASE_PORT ?? 5432),
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    ssl:
      process.env.DATABASE_SSL === "true"
        ? {
            rejectUnauthorized:
              process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false",
          }
        : false,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
    options: "-c default_transaction_read_only=on",
  });
  try {
    await conexion.connect();
    const { rows } = await conexion.query(
      `SELECT f.id::text, f.tipo, f.estado_codigo AS estado, e.beneficiaria_id::text AS "beneficiariaId",
              f.capturado_por::text AS autor, f.nino_id::text AS "ninoId",
              u.id_usuario::text AS "coordinacionId",
              EXISTS (
                SELECT 1 FROM new_horizons.asignacion_expediente a
                WHERE a.expediente_id = e.id_expediente AND a.area_id = t.area_id
                  AND a.empleado_id = u.id_empleado AND a.fecha_inicio <= CURRENT_TIMESTAMP
                  AND (a.fecha_fin IS NULL OR a.fecha_fin > CURRENT_TIMESTAMP)
              ) AS asignada
       FROM new_horizons.expediente e
       JOIN new_horizons.formulario_area f ON f.expediente_id = e.id_expediente
       JOIN new_horizons.tipo_formulario t ON t.codigo = f.tipo
       JOIN new_horizons.usuario autor ON autor.id_usuario = f.capturado_por
       JOIN new_horizons.usuario u ON u.nombre_usuario = $2 AND u.activo
       WHERE autor.nombre_usuario LIKE 'qa.%' AND EXISTS (
           SELECT 1 FROM new_horizons.ficha_atencion i
           JOIN new_horizons.usuario creador ON creador.id_usuario = i.creado_por_usuario_id
           WHERE i.expediente_id = e.id_expediente AND i.correlativo ~ '^SYN-FI-00[1-5]$'
             AND creador.nombre_usuario = 'qa.secretaria'
             AND (e.beneficiaria_id = $1::bigint OR (
               $3::boolean AND f.tipo = 'GUARDERIA' AND i.correlativo = 'SYN-FI-002'
               AND f.fecha_atencion = TIMESTAMPTZ '2026-01-20 15:00:00-06'
             ))
         )
       ORDER BY f.id`,
      [beneficiariaId, "qa." + rol, incluirControl],
    );
    return rows;
  } catch {
    throw new ErrorLaboratorio(
      "No se pudo leer el caso sintético de Coordinación en PostgreSQL local.",
    );
  } finally {
    await conexion.end().catch(() => {});
  }
}
