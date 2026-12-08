import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { CONSULTAR_REPORTE_ADMINISTRACION_SQL } from "./reportes-administracion.query";
import { ListarReportePersonasDto } from "../dto/listar-reporte-personas.dto";

export interface CampoOtroReporteria {
  seccion: string;
  campo: string;
}

export interface ValorOtroResumenRow {
  seccion: string;
  campo: string;
  valorNormalizado: string;
  etiquetaReporteria: string | null;
  vecesObservado: string;
  variantes: string[];
}

/** Encapsula las proyecciones JSONB y la escritura auditada de reportería. */
@Injectable()
export class ReportesRepository {
  constructor(private readonly dataSource: DataSource) {}

  /** Consulta en una sola fotografía transaccional los 17 bloques aprobados. */
  async consultarAdministracion(inicio: string, finExclusivo: string) {
    const [resultado] = await this.dataSource.query<
      Array<{ data: Record<string, unknown> }>
    >(CONSULTAR_REPORTE_ADMINISTRACION_SQL, [inicio, finExclusivo]);
    return resultado.data;
  }

  listarPersonas(inicio: string, fin: string, filtro: ListarReportePersonasDto) {
    const seguimiento = filtro.tipo === "SEGUIMIENTO";
    const sql = seguimiento ? `SELECT e.id::text id,b.nombre,e.fecha_atencion::date fecha,a.nombre_area area,t.nombre accion
      FROM new_horizons.entrada_evolutiva e JOIN new_horizons.expediente x ON x.id_expediente=e.expediente_id
      JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=x.beneficiaria_id JOIN new_horizons.area a ON a.id_area=e.area_id
      LEFT JOIN new_horizons.tipo_accion_evolutiva t ON t.tipo_accion_evolutiva_id=e.tipo_accion_evolutiva_id
      WHERE e.fecha_atencion >= ($1::date AT TIME ZONE 'America/Guatemala') AND e.fecha_atencion < ($2::date AT TIME ZONE 'America/Guatemala') AND ($3::bigint IS NULL OR e.id < $3::bigint) ORDER BY e.id DESC LIMIT $4`
    : `SELECT f.id_ficha_atencion::text id,coalesce(d.nombre_atencion,b.nombre) nombre,f.fecha::date fecha,
      coalesce(dep.nombre,'Sin dato') departamento,coalesce(mun.nombre,'Sin dato') municipio,
      extract(year from age($2::date,d.fecha_nacimiento))::int edad
      FROM new_horizons.reporteria_mujeres_periodo($1::date,$2::date) r JOIN new_horizons.ficha_atencion f ON f.id_ficha_atencion=r.ficha_atencion_id
      JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=r.beneficiaria_id LEFT JOIN new_horizons.ficha_atencion_foto_demografica d ON d.ficha_atencion_id=f.id_ficha_atencion
      LEFT JOIN new_horizons.departamento dep ON dep.departamento_id=d.departamento_origen_id LEFT JOIN new_horizons.municipio mun ON mun.municipio_id=d.municipio_origen_id
      WHERE ($3::bigint IS NULL OR f.id_ficha_atencion < $3::bigint) ORDER BY f.id_ficha_atencion DESC LIMIT $4`;
    return this.dataSource.query(sql,[inicio,fin,filtro.cursor ?? null,filtro.limite+1]);
  }

  /**
   * Agrega los valores históricos en PostgreSQL para evitar cargar todas las
   * secciones de las fichas en memoria. Los campos admitidos viajan como un
   * parámetro JSON y nunca se interpolan en la consulta.
   */
  listarValoresOtros(campos: CampoOtroReporteria[]) {
    return this.dataSource.query<ValorOtroResumenRow[]>(
      `WITH campos AS (
         SELECT seccion,campo
         FROM jsonb_to_recordset($1::jsonb) AS c(seccion text,campo text)
       ), observados AS (
         SELECT s.seccion,c.campo,
                new_horizons.normalizar_valor_otro(s.contenido ->> c.campo)
                  AS valor_normalizado,
                count(*)::text AS veces_observado,
                array_agg(DISTINCT s.contenido ->> c.campo
                          ORDER BY s.contenido ->> c.campo) AS variantes
         FROM new_horizons.ficha_atencion_seccion s
         JOIN new_horizons.ficha_atencion f
           ON f.id_ficha_atencion=s.ficha_atencion_id
         JOIN campos c ON c.seccion=s.seccion AND s.contenido ? c.campo
         WHERE f.tipo='INICIAL'
           AND jsonb_typeof(s.contenido -> c.campo)='string'
           AND new_horizons.normalizar_valor_otro(s.contenido ->> c.campo)<>''
         GROUP BY s.seccion,c.campo,
                  new_horizons.normalizar_valor_otro(s.contenido ->> c.campo)
       )
       SELECT coalesce(o.seccion,v.seccion) AS seccion,
              coalesce(o.campo,v.campo) AS campo,
              coalesce(o.valor_normalizado,v.valor_normalizado)
                AS "valorNormalizado",
              v.etiqueta_reporteria AS "etiquetaReporteria",
              coalesce(o.veces_observado,'0') AS "vecesObservado",
              coalesce(o.variantes,ARRAY[]::text[]) AS variantes
       FROM observados o
       FULL JOIN new_horizons.valor_otro_ficha_inicial v
         ON v.seccion=o.seccion
        AND v.campo=o.campo
        AND v.valor_normalizado=o.valor_normalizado
       ORDER BY coalesce(o.seccion,v.seccion),coalesce(o.campo,v.campo),
                coalesce(o.valor_normalizado,v.valor_normalizado)`,
      [JSON.stringify(campos)],
    );
  }

  /** Actualiza la etiqueta y cuenta sus usos en la misma transacción auditada. */
  actualizarEtiqueta(
    seccion: string,
    campo: string,
    valorNormalizado: string,
    etiqueta: string,
    administradorId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await manager.query(
        `SELECT set_config('new_horizons.actor_id',$1,true),
                set_config('new_horizons.motivo',$2,true)`,
        [administradorId, "Corrección de etiqueta para reportería"],
      );
      const actualizadas = await manager.query<Array<{ id: string }>>(
        `WITH actualizada AS (
           UPDATE new_horizons.valor_otro_ficha_inicial
         SET etiqueta_reporteria=$4,actualizado_por=$5::bigint,
             actualizado_en=clock_timestamp(),version=version+1
         WHERE seccion=$1 AND campo=$2 AND valor_normalizado=$3
           RETURNING id
         ) SELECT id::text FROM actualizada`,
        [seccion, campo, valorNormalizado, etiqueta, administradorId],
      );
      if (!actualizadas.length) return null;
      const [{ total }] = await manager.query<Array<{ total: string }>>(
        `SELECT count(*)::text AS total
         FROM new_horizons.ficha_atencion_seccion s
         JOIN new_horizons.ficha_atencion f
           ON f.id_ficha_atencion=s.ficha_atencion_id
         WHERE f.tipo='INICIAL' AND s.seccion=$1 AND s.contenido ? $2
           AND new_horizons.normalizar_valor_otro(s.contenido ->> $2)=$3`,
        [seccion, campo, valorNormalizado],
      );
      return Number(total);
    });
  }
}

