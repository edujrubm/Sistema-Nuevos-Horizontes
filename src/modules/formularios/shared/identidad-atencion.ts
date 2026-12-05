import type { EntityManager } from "typeorm";

/** Campos atómicos que preservan la identidad declarada al crear una atención. */
export interface IdentidadAtencion {
  nombreAtencion: string;
  documentoIdentificacionAtencion: string | null;
  tipoDocumentoAtencion: string | null;
  otroTipoDocumentoAtencion: string | null;
  fechaNacimientoAtencion: string | null;
}

/** Obtiene el documento vigente prioritario sin volver a introducir identidad en JSONB. */
export async function identidadBeneficiariaAlAtender(
  manager: EntityManager,
  beneficiariaId: string,
): Promise<IdentidadAtencion | null> {
  const rows = await manager.query<IdentidadAtencion[]>(
    `SELECT b.nombre AS "nombreAtencion",
            d.numero AS "documentoIdentificacionAtencion",
            d.tipo_documento AS "tipoDocumentoAtencion",
            d.otro_tipo_documento AS "otroTipoDocumentoAtencion",
            b.fecha_nac::text AS "fechaNacimientoAtencion"
     FROM new_horizons.beneficiaria b
     LEFT JOIN LATERAL (
       SELECT numero,tipo_documento,otro_tipo_documento
       FROM new_horizons.v_documentos_beneficiaria_priorizados
       WHERE beneficiaria_id=b.id_beneficiaria
       ORDER BY prioridad,id LIMIT 1
     ) d ON true
     WHERE b.id_beneficiaria=$1::bigint`,
    [beneficiariaId],
  );
  return rows[0] ?? null;
}
