import { EntityManager } from "typeorm";

import {
  aSnakeCase,
  CodigoTipoFormulario,
  TIPOS_FORMULARIO,
} from "./formulario-tipos";
import { FormularioAreaEntity } from "./entities/formulario-area.entity";
import {
  EstadoFormularioEntity,
  ProfesionalFormularioEntity,
} from "./entities/formulario-catalogos.entity";

export interface SujetoFormulario {
  id: string;
  nombre: string | null;
  documento: string | null;
  tipoDocumento: string | null;
  otroTipoDocumento: string | null;
  fechaNacimiento: string | null;
}

export interface ExpedienteFormulario extends SujetoFormulario {
  activa: boolean;
}

/** Comprueba la existencia de un estado en el catálogo autoritativo. */
export async function estadoFormularioExiste(
  manager: EntityManager,
  codigo: string,
) {
  return manager
    .getRepository(EstadoFormularioEntity)
    .exists({ where: { codigo } });
}

/** Comprueba que el profesional referenciado exista antes de persistir. */
export async function profesionalFormularioExiste(
  manager: EntityManager,
  id: string,
) {
  return manager
    .getRepository(ProfesionalFormularioEntity)
    .exists({ where: { id } });
}

/** Obtiene el expediente activo y la identidad vigente priorizada. */
export async function buscarExpedienteFormulario(
  manager: EntityManager,
  beneficiariaId: string,
) {
  const rows = await manager.query<ExpedienteFormulario[]>(
    `SELECT e.id_expediente::text AS id,
            coalesce((to_jsonb(e)->>'activo')::boolean,true) AS activa,
            b.nombre, documento.numero AS documento,
            documento.tipo_documento AS "tipoDocumento",
            documento.otro_tipo_documento AS "otroTipoDocumento",
            b.fecha_nac AS "fechaNacimiento"
     FROM new_horizons.expediente e
     JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
     LEFT JOIN LATERAL (
       SELECT numero,tipo_documento,otro_tipo_documento
       FROM new_horizons.v_documentos_beneficiaria_priorizados
       WHERE beneficiaria_id=b.id_beneficiaria
       ORDER BY prioridad,id LIMIT 1
     ) documento ON true
     WHERE e.beneficiaria_id=$1::bigint`,
    [beneficiariaId],
  );
  return rows[0] ?? null;
}

/** Obtiene un hijo únicamente cuando pertenece al expediente indicado. */
export async function buscarNinoFormulario(
  manager: EntityManager,
  ninoId: string,
  expedienteId: string,
) {
  const rows = await manager.query<SujetoFormulario[]>(
    `SELECT nino_id::text AS id,nombre,cui AS documento,
            CASE WHEN cui IS NULL THEN NULL ELSE 'DPI_CUI' END AS "tipoDocumento",
            NULL::text AS "otroTipoDocumento",fecha_nac AS "fechaNacimiento"
     FROM new_horizons.nino
     WHERE nino_id=$1::bigint AND expediente_id=$2::bigint`,
    [ninoId, expedienteId],
  );
  return rows[0] ?? null;
}

/** Inserta la cabecera con la identidad histórica en columnas atómicas. */
export async function insertarCabeceraFormulario(
  manager: EntityManager,
  entrada: {
    expedienteId: string;
    ninoId: string | null;
    tipo: string;
    estado: string;
    fechaAtencion: string;
    profesionalId: string;
    capturadoPor: string;
    sujeto: SujetoFormulario;
  },
) {
  const formulario = await manager.getRepository(FormularioAreaEntity).save({
    expedienteId: entrada.expedienteId,
    ninoId: entrada.ninoId,
    tipo: entrada.tipo,
    estadoCodigo: entrada.estado,
    fechaAtencion: new Date(entrada.fechaAtencion),
    profesionalId: entrada.profesionalId,
    capturadoPor: entrada.capturadoPor,
    nombreAtencion: entrada.sujeto.nombre,
    documentoIdentificacionAtencion: entrada.sujeto.documento,
    tipoDocumentoAtencion: entrada.sujeto.tipoDocumento,
    otroTipoDocumentoAtencion: entrada.sujeto.otroTipoDocumento,
    fechaNacimientoAtencion: entrada.sujeto.fechaNacimiento,
  });
  return formulario.id;
}

/** Inserta el detalle tipado correspondiente a la cabecera. */
export async function insertarDetalleFormulario(
  manager: EntityManager,
  formularioId: string,
  tipo: CodigoTipoFormulario,
  detalle: Record<string, unknown>,
) {
  const definicion = TIPOS_FORMULARIO[tipo];
  const entradas = Object.entries(detalle);
  const columnas = entradas.map(([campo]) => aSnakeCase(campo));
  const valores = entradas.map(([, valor]) => valor);
  // El tipo pertenece únicamente a la cabecera desde la migración 084.
  const nombres = ["formulario_id", ...columnas];
  const placeholders = nombres.map((_, indice) => `$${indice + 1}`);
  await manager.query(
    `INSERT INTO new_horizons.${definicion.tabla} (${nombres.join(",")})
     VALUES (${placeholders.join(",")})`,
    [formularioId, ...valores],
  );
}

/** Inserta el examen mental asociado cuando la variante lo incluye. */
export async function insertarExamenMental(
  manager: EntityManager,
  formularioId: string,
  examen: Record<string, unknown>,
) {
  const entradas = Object.entries(examen);
  const columnas = entradas.map(([campo]) => aSnakeCase(campo));
  const nombres = ["formulario_id", ...columnas];
  const placeholders = nombres.map((_, indice) => `$${indice + 1}`);
  await manager.query(
    `INSERT INTO new_horizons.psicologia_examen_mental (${nombres.join(",")})
     VALUES (${placeholders.join(",")})`,
    [formularioId, ...entradas.map(([, valor]) => valor)],
  );
}

/** Actualiza un detalle y permite crear sólo la extensión opcional solicitada. */
export async function actualizarDetalleFormulario(
  manager: EntityManager,
  tabla: string,
  formularioId: string,
  valores: Record<string, unknown>,
  insertarSiNoExiste = false,
) {
  const entradas = Object.entries(valores);
  if (!entradas.length) return;
  const asignaciones = entradas.map(
    ([campo], indice) => `${aSnakeCase(campo)}=$${indice + 2}`,
  );
  const parametros = [formularioId, ...entradas.map(([, valor]) => valor)];
  const resultado = await manager.query(
    `UPDATE new_horizons.${tabla} SET ${asignaciones.join(",")}
     WHERE formulario_id=$1::bigint`,
    parametros,
  );
  if (insertarSiNoExiste && resultado[1] === 0) {
    const columnas = entradas.map(([campo]) => aSnakeCase(campo));
    const nombres = ["formulario_id", ...columnas];
    const placeholders = nombres.map((_, indice) => `$${indice + 1}`);
    await manager.query(
      `INSERT INTO new_horizons.${tabla} (${nombres.join(",")})
       VALUES (${placeholders.join(",")})`,
      parametros,
    );
  }
}
