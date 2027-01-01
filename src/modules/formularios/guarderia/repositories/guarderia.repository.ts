import { HttpStatus, Injectable } from "@nestjs/common";
import { CrearNinoDto } from "../../../ninos/dto/crear-nino.dto";
import { NinoEntity } from "../../../ninos";
import { auditedTransaction } from "../../../../common/database/audited-transaction";
import { DataSource, EntityManager, QueryFailedError } from "typeorm";
import { ErrorPublicoException } from "../../../../common/errors/error-publico.exception";
import { ErrorApi } from "../../../../common/errors/error-api";
import { EditarHijoGuarderiaDto } from "../dto/editar-hijo-guarderia.dto";
import { GuardarResponsableGuarderiaDto } from "../dto/responsable-guarderia.dto";
import { BuscarGuarderiaDto, ListarHijosGuarderiaDto } from "../dto/busqueda-guarderia.dto";
import {
  ROLES_VIGENTES_CASO_SQL,
} from "../../../../common/database/autorizacion-caso-referido";

@Injectable()
export class GuarderiaRepository {
  constructor(private readonly data: DataSource) {}

  /** El alta se limita a expedientes activos y al personal de Guardería. */
  async registrarHijo(beneficiariaId: string, entrada: CrearNinoDto, actorId: string) {
    try {
      return await auditedTransaction(this.data, "Alta de hijo desde Guardería", async (manager) => {
        const roles = ROLES_VIGENTES_CASO_SQL.replaceAll(":actorId", "$2::bigint");
        const [caso] = await manager.query<{ id: string }[]>(`
          WITH roles AS (${roles})
          SELECT expediente.id_expediente::text AS id
          FROM new_horizons.expediente expediente
          WHERE expediente.beneficiaria_id=$1::bigint AND expediente.activo
            AND EXISTS (
              SELECT 1 FROM roles
              JOIN new_horizons.rol rol ON rol.id_rol=roles.rol_id AND rol.id_area=roles.id_area
              JOIN new_horizons.tipo_formulario tipo ON tipo.codigo='GUARDERIA' AND tipo.area_id=roles.id_area
              WHERE rol.tipo_rol IN ('trabajador_guarderia','coordinador_guarderia')
            )
          FOR UPDATE OF expediente`, [beneficiariaId, actorId]);
        if (!caso) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
        const repo = manager.getRepository(NinoEntity);
        const hijo = await repo.save(repo.create({
          expedienteId: caso.id,
          nombre: entrada.nombre.trim(),
          cui: entrada.cui ?? null,
          fechaNacimiento: entrada.fechaNacimiento ?? null,
          reconocido: entrada.reconocido ?? null,
          genero: entrada.genero ?? null,
        }));
        return { data: { id: hijo.id } };
      }, actorId);
    } catch (error) {
      if (error instanceof QueryFailedError && error.driverError?.constraint === "ux_nino_cui_normalizado")
        throw new ErrorPublicoException(HttpStatus.CONFLICT, "REGISTRO_DUPLICADO",
          "Ese CUI ya está registrado para otra niña o niño. Busca el CUI para revisar el registro existente.");
      throw error;
    }
  }

  desvincular(
    beneficiariaId: string,
    ninoId: string,
    actorId: string,
    accion: "solicitar" | "aprobar" | "rechazar",
    motivo: string,
  ) {
    return auditedTransaction(this.data, motivo, async (manager) => {
      const caso = await this.exigirHijoActivo(manager, beneficiariaId, ninoId, actorId);
      if (!caso.coordinacion && accion !== "solicitar") throw new ErrorApi("AREA_NO_AUTORIZADA");

      const ids = [ninoId, caso.expedienteId];
      const [pendiente] = await manager.query<Array<{ id: string }>>(
        `SELECT id::text FROM new_horizons.nino_desvinculacion_expediente
         WHERE nino_id=$1 AND expediente_id=$2 AND estado='PENDIENTE' FOR UPDATE`,
        ids,
      );
      if (accion !== "solicitar" && !pendiente) throw new ErrorApi("ESTADO_NO_PERMITIDO");
      const estado = accion === "rechazar" ? "RECHAZADA" : caso.coordinacion ? "APROBADA" : "PENDIENTE";
      if (pendiente && accion === "solicitar") throw new ErrorApi("ESTADO_NO_PERMITIDO");
      if (pendiente) {
        await manager.query(
          `UPDATE new_horizons.nino_desvinculacion_expediente
           SET estado=$2,resuelto_por=$3,resuelto_en=CURRENT_TIMESTAMP,motivo_resolucion=$4
           WHERE id=$1`,
          [pendiente.id, estado, actorId, motivo],
        );
      } else {
        await manager.query(
          `INSERT INTO new_horizons.nino_desvinculacion_expediente
             (nino_id,expediente_id,solicitado_por,motivo,estado,resuelto_por,resuelto_en,motivo_resolucion)
           VALUES ($1,$2,$3,$4,$5,CASE WHEN $5='APROBADA' THEN $3::bigint END,
             CASE WHEN $5='APROBADA' THEN CURRENT_TIMESTAMP END,CASE WHEN $5='APROBADA' THEN $4::text END)`,
          [...ids, actorId, motivo, estado],
        );
      }
      if (estado === "APROBADA") {
        await manager.query(
          `UPDATE new_horizons.guarderia_edicion_nino SET estado='RECHAZADA',resuelto_por=$2,
             resuelto_en=CURRENT_TIMESTAMP,motivo_resolucion='Vínculo con el expediente cerrado'
           WHERE nino_id=$1 AND estado='PENDIENTE'`, [ninoId, actorId],
        );
        await manager.query(
          `UPDATE new_horizons.nino SET activo=false,
             inactivado_en=CURRENT_TIMESTAMP, motivo_inactivacion=$3
           WHERE nino_id=$1 AND expediente_id=$2`,
          [...ids, motivo],
        );
      }
      return { estado };
    }, actorId);
  }

  private async exigirHijoActivo(
    manager: EntityManager, beneficiariaId: string, ninoId: string, actorId: string, escritura = true,
  ) {
    const roles = ROLES_VIGENTES_CASO_SQL.replaceAll(":actorId", "$3::bigint");
    const [caso] = await manager.query<Array<{ expedienteId: string; coordinacion: boolean; version: number; nombre: string | null; cui: string | null; fechaNacimiento: string | null }>>(
      `WITH roles AS (${roles})
       SELECT e.id_expediente::text AS "expedienteId", acceso.coordinacion, n.version,
              n.nombre, n.cui, n.fecha_nac::text AS "fechaNacimiento"
       FROM new_horizons.expediente e
       JOIN new_horizons.nino n ON n.expediente_id=e.id_expediente AND n.activo
       CROSS JOIN LATERAL (
         SELECT bool_or(r.tipo_rol='coordinador_guarderia') AS coordinacion
         FROM roles
         JOIN new_horizons.rol r ON r.id_rol=roles.rol_id AND r.id_area=roles.id_area
         JOIN new_horizons.tipo_formulario t ON t.codigo='GUARDERIA' AND t.area_id=roles.id_area
         WHERE r.tipo_rol IN ('trabajador_guarderia','coordinador_guarderia')
       ) acceso
       WHERE e.beneficiaria_id=$1::bigint AND n.nino_id=$2::bigint AND e.activo
         AND acceso.coordinacion IS NOT NULL
       ${escritura ? "FOR UPDATE OF e,n" : ""}`,
      [beneficiariaId, ninoId, actorId],
    );
    if (!caso) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
    return caso;
  }

  async editarHijo(beneficiariaId: string, ninoId: string, actorId: string, entrada: EditarHijoGuarderiaDto) {
    try {
      return await auditedTransaction(this.data, entrada.motivo, async (manager) => {
        const caso = await this.exigirHijoActivo(manager, beneficiariaId, ninoId, actorId);
        const [pendiente] = await manager.query(
          "SELECT id FROM new_horizons.guarderia_edicion_nino WHERE nino_id=$1 AND estado='PENDIENTE'",
          [ninoId],
        );
        if (pendiente) throw new ErrorApi("ESTADO_NO_PERMITIDO");
        if (entrada.cui) {
          const [duplicado] = await manager.query(
            `SELECT 1 FROM new_horizons.nino
             WHERE regexp_replace(cui::text, '[^0-9A-Za-z]', '', 'g')=$1 AND nino_id<>$2
               AND cui IS NOT NULL AND length(btrim(cui::text))>0`, [entrada.cui, ninoId],
          );
          if (duplicado) throw new ErrorPublicoException(HttpStatus.CONFLICT, "REGISTRO_DUPLICADO",
            "Ese CUI ya está registrado para otra niña o niño. Busca el CUI para revisar el registro existente.");
        }
        if (caso.nombre === entrada.nombre && caso.cui === (entrada.cui ?? null) &&
            caso.fechaNacimiento === entrada.fechaNacimiento)
          throw new ErrorApi("SOLICITUD_SIN_CAMBIOS");

        const estado = caso.coordinacion ? "APROBADA" : "PENDIENTE";
        await manager.query(
          `INSERT INTO new_horizons.guarderia_edicion_nino
             (nino_id,version_nino,nombre,cui,fecha_nac,motivo,solicitado_por,estado,
               resuelto_por,resuelto_en,motivo_resolucion)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,CASE WHEN $8='APROBADA' THEN $7::bigint END,
             CASE WHEN $8='APROBADA' THEN CURRENT_TIMESTAMP END,CASE WHEN $8='APROBADA' THEN $6::varchar END)`,
          [ninoId, caso.version, entrada.nombre, entrada.cui ?? null, entrada.fechaNacimiento,
            entrada.motivo, actorId, estado],
        );
        if (caso.coordinacion) await this.actualizarDatosHijo(manager, ninoId, entrada);
        return { estado };
      }, actorId);
    } catch (error) {
      if (error instanceof QueryFailedError && error.driverError?.constraint === "ux_nino_cui_normalizado")
        throw new ErrorPublicoException(HttpStatus.CONFLICT, "REGISTRO_DUPLICADO",
          "Ese CUI ya está registrado para otra niña o niño. Busca el CUI para revisar el registro existente.");
      throw error;
    }
  }

  async resolverEdicion(
    beneficiariaId: string, ninoId: string, actorId: string,
    accion: "aprobar" | "rechazar", motivo: string,
  ) {
    try {
      return await auditedTransaction(this.data, motivo, async (manager) => {
        const caso = await this.exigirHijoActivo(manager, beneficiariaId, ninoId, actorId);
        if (!caso.coordinacion) throw new ErrorApi("AREA_NO_AUTORIZADA");
        const [solicitud] = await manager.query<Array<EditarHijoGuarderiaDto & { id: string; version: number }>>(
          `SELECT id::text,version_nino AS version,nombre,cui,fecha_nac::text AS "fechaNacimiento"
           FROM new_horizons.guarderia_edicion_nino WHERE nino_id=$1 AND estado='PENDIENTE' FOR UPDATE`,
          [ninoId],
        );
        if (!solicitud) throw new ErrorApi("ESTADO_NO_PERMITIDO");
        const estado = accion === "aprobar" ? "APROBADA" : "RECHAZADA";
        if (estado === "APROBADA") {
          if (solicitud.version !== caso.version) throw new ErrorApi("VERSION_DESACTUALIZADA");
          await this.actualizarDatosHijo(manager, ninoId, solicitud);
        }
        await manager.query(
          `UPDATE new_horizons.guarderia_edicion_nino
           SET estado=$2,resuelto_por=$3,resuelto_en=CURRENT_TIMESTAMP,motivo_resolucion=$4 WHERE id=$1`,
          [solicitud.id, estado, actorId, motivo],
        );
        return { estado };
      }, actorId);
    } catch (error) {
      if (error instanceof QueryFailedError && error.driverError?.constraint === "ux_nino_cui_normalizado")
        throw new ErrorPublicoException(HttpStatus.CONFLICT, "REGISTRO_DUPLICADO",
          "Ese CUI ya está registrado para otra niña o niño. Busca el CUI para revisar el registro existente.");
      throw error;
    }
  }

  private actualizarDatosHijo(manager: EntityManager, ninoId: string, datos: EditarHijoGuarderiaDto) {
    return manager.query(
      `UPDATE new_horizons.nino SET nombre=$2,cui=$3,fecha_nac=$4 WHERE nino_id=$1`,
      [ninoId, datos.nombre, datos.cui ?? null, datos.fechaNacimiento],
    );
  }

  listarResponsables(beneficiariaId: string, ninoId: string, actorId: string) {
    return this.data.transaction("REPEATABLE READ", async (manager) => {
      await this.exigirHijoActivo(manager, beneficiariaId, ninoId, actorId, false);
      const datos = await manager.query(
        `SELECT id::text,nombre,tipo_documento AS "tipoDocumento",numero_documento AS "numeroDocumento",
                relacion,telefono,version
         FROM new_horizons.guarderia_responsable_nino WHERE nino_id=$1 AND activo ORDER BY nombre,id`,
        [ninoId],
      );
      return { datos };
    });
  }

  async guardarResponsable(
    beneficiariaId: string, ninoId: string, actorId: string,
    datos: GuardarResponsableGuarderiaDto, id?: string,
  ) {
    try {
      return await auditedTransaction(this.data, datos.motivo, async (manager) => {
        await this.exigirHijoActivo(manager, beneficiariaId, ninoId, actorId);
        const tipo = datos.tipoDocumento ?? "DPI_CUI";
        const numero = tipo === "DPI_CUI" ? datos.cui : datos.numeroDocumento;
        const valores = [ninoId, datos.nombre, tipo, numero, datos.relacion, datos.telefono];
        if (id) {
          await this.exigirResponsable(manager, ninoId, id, datos.version);
          await manager.query(
            `UPDATE new_horizons.guarderia_responsable_nino
             SET nombre=$2,tipo_documento=$3,numero_documento=$4,relacion=$5,telefono=$6,version=version+1
             WHERE nino_id=$1 AND id=$7`, [...valores, id],
          );
        } else {
          await manager.query(
            `INSERT INTO new_horizons.guarderia_responsable_nino
               (nino_id,nombre,tipo_documento,numero_documento,relacion,telefono) VALUES ($1,$2,$3,$4,$5,$6)`,
            valores,
          );
        }
        return { guardado: true };
      }, actorId);
    } catch (error) {
      if (error instanceof QueryFailedError && error.driverError?.constraint === "ux_guarderia_responsable_nino_activo")
        throw new ErrorPublicoException(HttpStatus.CONFLICT, "REGISTRO_DUPLICADO",
          "Ya existe un responsable con ese documento para este niño.");
      throw error;
    }
  }

  quitarResponsable(beneficiariaId: string, ninoId: string, actorId: string, id: string, version: number, motivo: string) {
    return auditedTransaction(this.data, motivo, async (manager) => {
      await this.exigirHijoActivo(manager, beneficiariaId, ninoId, actorId);
      await this.exigirResponsable(manager, ninoId, id, version);
      await manager.query(
        "UPDATE new_horizons.guarderia_responsable_nino SET activo=false,version=version+1 WHERE id=$1",
        [id],
      );
      return { eliminado: true };
    }, actorId);
  }

  private async exigirResponsable(manager: EntityManager, ninoId: string, id: string, version: number) {
    const [actual] = await manager.query<Array<{ version: number }>>(
      "SELECT version FROM new_horizons.guarderia_responsable_nino WHERE nino_id=$1 AND id=$2 AND activo FOR UPDATE",
      [ninoId, id],
    );
    if (!actual) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
    if (actual.version !== version) throw new ErrorApi("VERSION_DESACTUALIZADA");
  }

  async buscar(filtro: BuscarGuarderiaDto, actorId: string) {
    const roles = ROLES_VIGENTES_CASO_SQL.replaceAll(":actorId", "$1::bigint");
    return this.data.transaction("REPEATABLE READ", async (manager) => {
      const [acceso] = await manager.query(
        `WITH roles AS (${roles})
         SELECT 1 FROM roles
         JOIN new_horizons.rol r ON r.id_rol=roles.rol_id AND r.id_area=roles.id_area
         JOIN new_horizons.tipo_formulario t ON t.codigo='GUARDERIA' AND t.area_id=roles.id_area
         WHERE r.tipo_rol IN ('trabajador_guarderia','coordinador_guarderia') LIMIT 1`,
        [actorId],
      );
      if (!acceso) throw new ErrorApi("AREA_NO_AUTORIZADA");
      const consulta = `WITH criterio AS (
        SELECT lower(translate($1::text,'ÁÉÍÓÚÜáéíóúü','AEIOUUaeiouu')) AS nombre,
               upper(regexp_replace($1::text,'[[:space:]-]+','','g')) AS documento
      ), casos AS (
        SELECT e.id_expediente,b.id_beneficiaria::text AS "beneficiariaId",b.nombre
        FROM new_horizons.expediente e
        JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
        WHERE e.activo
      ), coincidencias AS (
        SELECT 'beneficiaria' AS tipo,c."beneficiariaId" AS id,c."beneficiariaId",c.nombre,
               NULL::text AS "ninoId",NULL::text AS "nombreNino",NULL::text AS "nombreBeneficiaria"
        FROM casos c CROSS JOIN criterio q
        WHERE strpos(lower(translate(c.nombre,'ÁÉÍÓÚÜáéíóúü','AEIOUUaeiouu')),q.nombre)>0
           OR (q.documento<>'' AND EXISTS (
             SELECT 1 FROM new_horizons.v_documentos_beneficiaria_priorizados d
             WHERE d.beneficiaria_id=c."beneficiariaId"::bigint
               AND upper(regexp_replace(d.numero,'[[:space:]-]+','','g'))=q.documento
           ))
        UNION ALL
        SELECT 'hijo',n.nino_id::text,c."beneficiariaId",n.nombre,n.nino_id::text,n.nombre,c.nombre
        FROM casos c JOIN new_horizons.nino n ON n.expediente_id=c.id_expediente AND n.activo
        CROSS JOIN criterio q
        WHERE strpos(lower(translate(n.nombre,'ÁÉÍÓÚÜáéíóúü','AEIOUUaeiouu')),q.nombre)>0
           OR (q.documento ~ '^[0-9]{13}$' AND regexp_replace(n.cui::text,'[^0-9A-Za-z]','','g')=q.documento)
        UNION ALL
        SELECT 'responsable',r.id::text,c."beneficiariaId",r.nombre,n.nino_id::text,n.nombre,c.nombre
        FROM casos c JOIN new_horizons.nino n ON n.expediente_id=c.id_expediente AND n.activo
        JOIN new_horizons.guarderia_responsable_nino r ON r.nino_id=n.nino_id AND r.activo
        CROSS JOIN criterio q
        WHERE strpos(lower(translate(r.nombre,'ÁÉÍÓÚÜáéíóúü','AEIOUUaeiouu')),q.nombre)>0
           OR (q.documento<>'' AND upper(regexp_replace(r.numero_documento,'[[:space:]-]+','','g'))=q.documento)
      )`;
      const parametros = [filtro.termino];
      const [{ total }] = await manager.query(
        consulta + " SELECT count(*)::int AS total FROM coincidencias", parametros,
      );
      const datos = await manager.query(
        consulta + " SELECT * FROM coincidencias ORDER BY tipo,nombre,id LIMIT $2 OFFSET $3",
        [...parametros, filtro.limite, (filtro.pagina - 1) * filtro.limite],
      );
      return { datos, total, pagina: filtro.pagina, limite: filtro.limite };
    });
  }

  /** El selector permite captura en expedientes activos y muestra historial según la ficha confirmada. */
  async listarHijos(
    beneficiariaId: string,
    filtro: ListarHijosGuarderiaDto,
    confirmado: string,
    actorId: string,
  ) {
    return this.data.transaction("REPEATABLE READ", async (manager) => {
      const roles = ROLES_VIGENTES_CASO_SQL.replaceAll(
        ":actorId",
        "$2::bigint",
      );
      const [acceso] = await manager.query<
        Array<{ id: string; inscribir: boolean; historial: boolean; registrarHijo: boolean; coordinacion: boolean; admisionConfirmada: boolean }>
      >(
        `WITH roles AS (${roles})
         SELECT expediente.id_expediente::text AS id,
           EXISTS (
             SELECT 1 FROM new_horizons.ficha_atencion inicial
             WHERE inicial.expediente_id=expediente.id_expediente
               AND inicial.tipo='INICIAL' AND inicial.estado='CONFIRMADA'
           ) AS "admisionConfirmada",
           COALESCE(bool_or(expediente.activo AND roles.id_area=tipo.area_id
             AND p.tipo_permisos='inscribir' AND r.tipo_recursos='datos_infantiles'),false) AS inscribir,
           COALESCE(bool_or(expediente.activo AND roles.id_area=tipo.area_id
             AND rol.tipo_rol IN ('trabajador_guarderia','coordinador_guarderia')),false) AS "registrarHijo",
           COALESCE(bool_or(expediente.activo AND roles.id_area=tipo.area_id
             AND rol.tipo_rol='coordinador_guarderia'),false) AS coordinacion,
           COALESCE(bool_or(p.tipo_permisos='consultar' AND (
             r.tipo_recursos='expediente_completo'
             OR (roles.id_area=tipo.area_id AND r.tipo_recursos='fichas_area')
           )),false) AS historial
         FROM new_horizons.expediente expediente
         JOIN new_horizons.tipo_formulario tipo ON tipo.codigo='GUARDERIA'
         CROSS JOIN roles
         JOIN new_horizons.rol rol ON rol.id_rol=roles.rol_id
         JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=roles.rol_id
         JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
         JOIN new_horizons.recursos r ON r.id_recursos=rp.id_recursos
         WHERE expediente.beneficiaria_id=$1::bigint
         GROUP BY expediente.id_expediente`,
        [beneficiariaId, actorId],
      );
      if (!acceso || (!acceso.inscribir && !acceso.historial && !acceso.registrarHijo))
        throw new ErrorApi("REGISTRO_NO_ENCONTRADO");

      // La consulta histórica muestra la identidad declarada en la ficha, acotada a esa atención.
      const seleccion = `SELECT n.nino_id::text AS "ninoId",
           CASE WHEN ($3::boolean OR $5::boolean) AND n.activo THEN n.nombre ELSE ficha.nombre_atencion END AS nombre,
           (CASE WHEN ($3::boolean OR $5::boolean) AND n.activo THEN n.fecha_nac ELSE ficha.fecha_nacimiento_atencion END)::text AS "fechaNac",
           CASE WHEN $5::boolean AND n.activo THEN n.cui END AS cui,
           n.expediente_id::text AS "expedienteId",
           ($5::boolean AND n.activo AND EXISTS (
             SELECT 1 FROM new_horizons.nino_desvinculacion_expediente solicitud
             WHERE solicitud.nino_id=n.nino_id AND solicitud.expediente_id=n.expediente_id
               AND solicitud.estado='PENDIENTE'
           )) AS "desvinculacionPendiente",
           CASE WHEN $5::boolean AND n.activo THEN (
             SELECT jsonb_build_object('nombre',c.nombre,'cui',c.cui,'fechaNacimiento',c.fecha_nac,'motivo',c.motivo)
             FROM new_horizons.guarderia_edicion_nino c WHERE c.nino_id=n.nino_id AND c.estado='PENDIENTE'
           ) END AS "edicionPendiente",
           n.activo AND $3::boolean AS "puedeInscribir",
           n.activo AND $5::boolean AS "puedeDesvincular", ficha.id IS NOT NULL AS inscrito,
           ($3::boolean AND EXISTS (
             SELECT 1 FROM new_horizons.formulario_area propio
             WHERE propio.nino_id=n.nino_id AND propio.expediente_id=n.expediente_id
               AND propio.tipo='GUARDERIA' AND propio.estado_codigo=$7
               AND propio.capturado_por=$6::bigint
           )) AS "tieneBorrador"
         FROM new_horizons.nino n
         LEFT JOIN LATERAL (
           SELECT f.id,f.nombre_atencion,f.fecha_nacimiento_atencion
           FROM new_horizons.formulario_area f
           JOIN new_horizons.ficha_guarderia g ON g.formulario_id=f.id
           WHERE f.nino_id=n.nino_id AND f.expediente_id=n.expediente_id
             AND f.tipo='GUARDERIA' AND f.estado_codigo=$2
           ORDER BY f.fecha_atencion DESC,f.id DESC LIMIT 1
         ) ficha ON true
         WHERE n.expediente_id=$1::bigint AND ($8::bigint IS NULL OR n.nino_id=$8::bigint)
           AND ((($3::boolean OR $5::boolean) AND n.activo) OR ($4::boolean AND ficha.id IS NOT NULL))`;

      const parametros = [
        acceso.id,
        confirmado,
        acceso.inscribir,
        acceso.historial,
        acceso.registrarHijo,
        actorId,
        process.env.FORM_DRAFT_STATE_CODE ?? "BORRADOR",
        filtro.ninoId ?? null,
      ];
      const [conteo] = await manager.query<Array<{ total: number }>>(
        `SELECT count(*)::int AS total FROM (${seleccion}) autorizados`,
        parametros,
      );
      if (!conteo.total && !acceso.inscribir && !acceso.registrarHijo)
        throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
      const datos = await manager.query(
        `${seleccion} ORDER BY n.nino_id LIMIT $9 OFFSET $10`,
        [...parametros, filtro.limite, (filtro.pagina - 1) * filtro.limite],
      );
      return {
        datos,
        puedeRegistrarHijo: acceso.registrarHijo,
        admisionConfirmada: acceso.admisionConfirmada,
        puedeAprobarDesvinculacion: acceso.coordinacion,
        pagina: filtro.pagina,
        limite: filtro.limite,
        total: conteo.total,
      };
    });
  }
}
