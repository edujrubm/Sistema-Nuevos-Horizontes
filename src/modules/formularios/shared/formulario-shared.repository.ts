import { validarConfirmacionGuarderia } from "../guarderia/validation/validar-confirmacion-guarderia";
import { validarDetalleMedicina, validarDetalleParaConfirmar } from "./validar-detalle-para-confirmar";
import { ErrorApi } from "../../../common/errors/error-api";
import { ErrorPublicoException } from "../../../common/errors/error-publico.exception";
import { ConflictException, ForbiddenException, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DataSource, EntityManager } from "typeorm";
import { CASO_REFERIDO_Y_ASIGNADO_SQL, ROLES_VIGENTES_CASO_SQL } from "../../../common/database/autorizacion-caso-referido";
import { establecerActorAutenticado } from "../../../common/database/actor-autenticado";
import { FormularioAdapterRegistry } from "./formulario-adapter.registry";

import { ActualizarFormularioDto } from "./dto/actualizar-formulario.dto";
import { CrearFormularioDto } from "./dto/crear-formulario.dto";
import { ListarFormulariosDto } from "./dto/listar-formularios.dto";
import {
  aSnakeCase,
  aCamelCase,
  CodigoTipoFormulario,
  CAMPOS_EXAMEN_MENTAL,
  esCodigoTipoFormulario,
  DefinicionTipoFormulario,
  TIPOS_FORMULARIO,
  validarCamposDetalleFormulario,
} from "./formulario-tipos";

import type { FormularioAreaRow } from "./contracts/formulario-area-row";

function admiteCaptura(tipo: string): tipo is Exclude<CodigoTipoFormulario, "REFERENCIA_LEGAL"> {
  return esCodigoTipoFormulario(tipo) && tipo !== "REFERENCIA_LEGAL";
}
interface ContextoAuditoria {
  usuarioId: string;
  empleadoId: string;
}

@Injectable()
export class FormularioSharedRepository {
  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
    private readonly adaptadores: FormularioAdapterRegistry,
  ) {}

  private get estadoBorrador() {
    return this.config.get<string>("FORM_DRAFT_STATE_CODE", "BORRADOR");
  }

  private get estadoConfirmado() {
    return this.config.get<string>("FORM_CONFIRMED_STATE_CODE", "CONFIRMADO");
  }

  private get estadoDescartado() {
    return this.config.get<string>("FORM_DISCARDED_STATE_CODE", "DESCARTADO");
  }

  private async prepararAuditoria(
    manager: EntityManager,
    motivo: string,
  ): Promise<ContextoAuditoria> {
    const username = this.config.get<string>(
      "AUDIT_ACTOR_USERNAME",
      "actor_pruebas_persona1",
    );
    const rows = await manager.query<ContextoAuditoria[]>(
      `SELECT u.id_usuario::text AS "usuarioId",
              u.id_empleado::text AS "empleadoId"
       FROM new_horizons.usuario u
       WHERE u.nombre_usuario = $1`,
      [username],
    );
    if (!rows[0])
      throw new Error("No existe el actor técnico de auditoría configurado.");
    await manager.query("SELECT set_config('new_horizons.actor_id',$1,true)", [
      rows[0].usuarioId,
    ]);
    await manager.query("SELECT set_config('new_horizons.motivo',$1,true)", [
      motivo,
    ]);
    return rows[0];
  }

  private async estadoExiste(manager: EntityManager, codigo: string) {
    const rows = await manager.query<Array<{ existe: boolean }>>(
      `SELECT EXISTS(
         SELECT 1 FROM new_horizons.estado_formulario WHERE codigo = $1
       ) AS existe`,
      [codigo],
    );
    return rows[0]?.existe ?? false;
  }

  private detalleSql() {
    return `new_horizons.local_json_seguro(COALESCE(
      to_jsonb(pm) - 'formulario_id' - 'tipo',
      to_jsonb(pn) - 'formulario_id' - 'tipo',
      to_jsonb(fs) - 'formulario_id' - 'tipo',
      to_jsonb(cm) - 'formulario_id' - 'tipo',
      to_jsonb(fl) - 'formulario_id' - 'tipo',
      to_jsonb(rl) - 'formulario_id' - 'tipo',
      to_jsonb(fg) - 'formulario_id' - 'tipo',
      '{}'::jsonb
    ))`;
  }

  private joinsDetalleSql() {
    return `LEFT JOIN new_horizons.psicologia_mujer pm ON pm.formulario_id=f.id
      LEFT JOIN new_horizons.psicologia_ninez pn ON pn.formulario_id=f.id
      LEFT JOIN new_horizons.ficha_social fs ON fs.formulario_id=f.id
      LEFT JOIN new_horizons.consulta_medica cm ON cm.formulario_id=f.id
      LEFT JOIN new_horizons.ficha_legal fl ON fl.formulario_id=f.id
      LEFT JOIN new_horizons.referencia_legal rl ON rl.formulario_id=f.id
      LEFT JOIN new_horizons.ficha_guarderia fg ON fg.formulario_id=f.id
      LEFT JOIN new_horizons.psicologia_examen_mental pem ON pem.formulario_id=f.id`;
  }

  private selectFormularioSql(conBeneficiaria = false) {
    return `SELECT f.id::text AS id,
        ${conBeneficiaria ? 'expediente.beneficiaria_id::text AS "beneficiariaId",' : ""}
        f.expediente_id::text AS "expedienteId",
        f.nino_id::text AS "ninoId",
        tf.area_id::text AS "areaId", a.nombre_area AS area,
        f.tipo, f.estado_codigo AS estado,
        f.fecha_atencion AS "fechaAtencion",
        f.profesional_id::text AS "profesionalId",
        f.capturado_por::text AS "capturadoPor",
        f.firmado_por_usuario_id::text AS "firmadoPorUsuarioId", f.firmado_en AS "firmadoEn",
        f.creado_en AS "creadoEn", f.actualizado_en AS "actualizadoEn",
        f.version, ${this.detalleSql()} AS detalle,
        CASE WHEN pem.formulario_id IS NULL THEN NULL
          ELSE to_jsonb(pem) - 'formulario_id' END AS "examenMental"
      FROM new_horizons.formulario_area f
      JOIN new_horizons.tipo_formulario tf ON tf.codigo=f.tipo
      JOIN new_horizons.area a ON a.id_area=tf.area_id
      ${this.joinsDetalleSql()}`;
  }

  /** Los filtros del cliente pueden acotar el listado, pero nunca añadir expedientes o áreas. */
  private consultaAutorizadaSql(actorParametro: number) {
    const actor = `$${actorParametro}::bigint`;
    const borrador = `$${actorParametro + 1}::text`;
    const confirmado = `$${actorParametro + 2}::text`;
    const roles = ROLES_VIGENTES_CASO_SQL.replaceAll(":actorId", actor);
    return `WITH roles AS (${roles})
       ${this.selectFormularioSql(true)}
       JOIN new_horizons.expediente expediente ON expediente.id_expediente=f.expediente_id
       WHERE EXISTS (
         SELECT 1 FROM roles
         JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=roles.rol_id
         JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
         JOIN new_horizons.recursos rec ON rec.id_recursos=rp.id_recursos
         WHERE (p.tipo_permisos='consultar' AND rec.tipo_recursos='expediente_completo')
           OR (roles.id_area=tf.area_id AND f.estado_codigo=${confirmado}
             AND (p.tipo_permisos='consultar' AND rec.tipo_recursos='fichas_area'
               OR (f.tipo='GUARDERIA' AND f.capturado_por=${actor}
                 AND p.tipo_permisos='editar' AND rec.tipo_recursos='fichas_guarderia')))
           OR (expediente.activo AND roles.id_area=tf.area_id
             AND (f.nino_id IS NULL OR (f.tipo='GUARDERIA' AND EXISTS (
               SELECT 1 FROM new_horizons.nino n
               WHERE n.nino_id=f.nino_id AND n.expediente_id=f.expediente_id AND n.activo
             )) OR (f.tipo<>'GUARDERIA' AND ${CASO_REFERIDO_Y_ASIGNADO_SQL}))
             AND (
               (f.estado_codigo=${borrador} AND f.capturado_por=${actor}
                 AND p.tipo_permisos='gestionar' AND (
                   rec.tipo_recursos='fichas_area'
                   OR (f.tipo='LEGAL' AND rec.tipo_recursos='fichas_legales')
                   OR (f.tipo='SOCIAL' AND rec.tipo_recursos='fichas_sociales')
                 ))
               OR (f.tipo='GUARDERIA' AND f.nino_id IS NOT NULL
                 AND f.estado_codigo=${borrador} AND f.capturado_por=${actor}
                 AND p.tipo_permisos='editar' AND rec.tipo_recursos='fichas_guarderia')
               OR (p.tipo_permisos='consultar' AND rec.tipo_recursos=CASE a.nombre_area
                 WHEN 'Medicina' THEN 'fichas_medicas'
                 WHEN 'Psicología' THEN 'fichas_psicologicas'
                 WHEN 'Legal' THEN 'fichas_legales'
                 WHEN 'Trabajo Social' THEN 'fichas_sociales'
               END AND (
                 f.profesional_id=roles.id_empleado OR EXISTS (
                   SELECT 1 FROM new_horizons.asignacion_expediente ae
                   WHERE ae.expediente_id=expediente.id_expediente AND ae.area_id=tf.area_id
                     AND ae.empleado_id=roles.id_empleado AND ae.fecha_inicio<=CURRENT_TIMESTAMP
                     AND (ae.fecha_fin IS NULL OR ae.fecha_fin>CURRENT_TIMESTAMP)
                 )
               ))
             )
           )
       )`;
  }

  async listarPaginaAutorizada(beneficiariaId: string, tipo: CodigoTipoFormulario, pagina: number, limite: number, actorId: string) {
    const filtro = "expediente.beneficiaria_id=$1::bigint AND f.tipo=$2 AND f.estado_codigo<>$3";
    return this.paginarConsultaAutorizada(filtro, [beneficiariaId, tipo, this.estadoDescartado], pagina, limite, actorId);
  }

  listarHistorialGuarderia(ninoId: string, pagina: number, limite: number, actorId: string) {
    // El historial conserva las confirmadas y permite retomar únicamente el borrador propio.
    const filtro = `f.nino_id=$1::bigint AND f.tipo=$2
      AND (f.estado_codigo=$3 OR (f.estado_codigo=$5 AND f.capturado_por=$4::bigint))`;
    return this.paginarConsultaAutorizada(filtro, [ninoId, "GUARDERIA", this.estadoConfirmado], pagina, limite, actorId);
  }

  /** El conteo y la página reutilizan exactamente el filtro autorizado. */
  private paginarConsultaAutorizada(filtro: string, sujeto: string[], pagina: number, limite: number, actorId: string) {
    return this.dataSource.transaction("REPEATABLE READ", async (manager) => {
      const sql = `${this.consultaAutorizadaSql(4)} AND ${filtro}`;
      const parametros = [...sujeto, actorId, this.estadoBorrador, this.estadoConfirmado];
      const datos = await manager.query<FormularioAreaRow[]>(
        `${sql} ORDER BY f.fecha_atencion DESC,f.id DESC LIMIT $7 OFFSET $8`,
        [...parametros, limite, (pagina - 1) * limite],
      );
      const [conteo] = await manager.query<Array<{ total: number }>>(
        `SELECT count(*)::int AS total FROM (${sql}) autorizados`,
        parametros,
      );
      return { datos, total: conteo.total, pagina, limite };
    });
  }

  async listarBorradoresPropios(actorId: string, pagina: number, limite: number) {
    return this.dataSource.transaction("REPEATABLE READ", async (manager) => {
      const consulta = `SELECT f.id::text,f.tipo,
          e.beneficiaria_id::text AS "beneficiariaId",b.nombre,
          f.fecha_atencion AS "fechaAtencion"
        FROM new_horizons.formulario_area f
        JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id AND e.activo
        JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
        JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo
        WHERE f.capturado_por=$1::bigint AND f.estado_codigo=$2
          AND f.tipo IN ('LEGAL','SOCIAL') AND EXISTS (
            SELECT 1 FROM roles
            JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=roles.rol_id
            JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
            JOIN new_horizons.recursos r ON r.id_recursos=rp.id_recursos
            WHERE roles.id_area=t.area_id AND p.tipo_permisos='gestionar'
              AND r.tipo_recursos IN ('fichas_area', CASE f.tipo WHEN 'LEGAL' THEN 'fichas_legales' ELSE 'fichas_sociales' END)
          )`;
      const roles = ROLES_VIGENTES_CASO_SQL.replaceAll(":actorId", "$1::bigint");
      const parametros = [actorId, this.estadoBorrador];
      const [{ total }] = await manager.query(
        `WITH roles AS (${roles}) SELECT count(*)::int AS total FROM (${consulta}) borradores`, parametros,
      );
      const datos = await manager.query(
        `WITH roles AS (${roles}) ${consulta} ORDER BY f.fecha_atencion DESC,f.id DESC LIMIT $3 OFFSET $4`,
        [...parametros, limite, (pagina - 1) * limite],
      );
      return { datos, total, pagina, limite };
    });
  }

  async consultarCorreccion(id: string, actorId: string) {
    const roles = ROLES_VIGENTES_CASO_SQL.replaceAll(":actorId", "$2::bigint");
    const [estado] = await this.dataSource.query(
      `WITH roles AS (${roles}), acceso AS (
         SELECT p.tipo_permisos AS permiso,r.tipo_recursos AS recurso,f.profesional_id,
                roles.id_empleado,f.expediente_id,t.area_id
         FROM new_horizons.formulario_area f
         JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id AND e.activo
         JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo
         JOIN roles ON roles.id_area=t.area_id
         JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=roles.rol_id
         JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
         JOIN new_horizons.recursos r ON r.id_recursos=rp.id_recursos
         WHERE f.id=$1::bigint AND f.tipo IN ('LEGAL','SOCIAL') AND f.estado_codigo=$3
       ), capacidades AS (
         SELECT EXISTS (SELECT 1 FROM acceso a WHERE a.permiso='solicitar_correccion' AND a.recurso='correcciones'
           AND (a.profesional_id=a.id_empleado OR EXISTS (
             SELECT 1 FROM new_horizons.asignacion_expediente ae
             WHERE ae.expediente_id=a.expediente_id AND ae.area_id=a.area_id AND ae.empleado_id=a.id_empleado
               AND ae.fecha_inicio<=CURRENT_TIMESTAMP AND (ae.fecha_fin IS NULL OR ae.fecha_fin>CURRENT_TIMESTAMP)
           ))) AS solicitar,
           EXISTS (SELECT 1 FROM acceso a JOIN new_horizons.coordinacion_usuario c
             ON c.usuario_id=$2::bigint AND c.area_id=a.area_id AND c.revocado_en IS NULL
             WHERE a.permiso='aprobar' AND a.recurso='correcciones') AS aprobar
       )
       SELECT solicitar AS "puedeSolicitar",
         EXISTS (SELECT 1 FROM new_horizons.autorizacion_modificacion_ficha x
           WHERE x.formulario_area_id=$1 AND x.solicitante_usuario_id=$2 AND x.estado='PENDIENTE') AS pendiente,
         (EXISTS (SELECT 1 FROM acceso WHERE permiso='corregir' AND recurso='registros_area') AND
           EXISTS (SELECT 1 FROM new_horizons.autorizacion_modificacion_ficha x
             WHERE x.formulario_area_id=$1 AND x.solicitante_usuario_id=$2 AND x.estado='APROBADA'
               AND x.vence_en>clock_timestamp())) AS "puedeActualizar",
         CASE WHEN aprobar THEN coalesce((
           SELECT jsonb_agg(jsonb_build_object('id',x.id_autorizacion::text,'motivo',x.motivo_solicitud,'solicitante',u.nombre_usuario)
             ORDER BY x.solicitado_en,x.id_autorizacion)
           FROM new_horizons.autorizacion_modificacion_ficha x
           JOIN new_horizons.usuario u ON u.id_usuario=x.solicitante_usuario_id
           WHERE x.formulario_area_id=$1 AND x.estado='PENDIENTE'), '[]'::jsonb) ELSE '[]'::jsonb END AS solicitudes
       FROM capacidades`, [id, actorId, this.estadoConfirmado],
    );
    return estado;
  }

  async obtenerAutorizado(id: string, actorId: string) {
    const [fila] = await this.dataSource.query<FormularioAreaRow[]>(
      `${this.consultaAutorizadaSql(3)} AND f.id=$1::bigint AND f.estado_codigo<>$2`,
      [id, this.estadoDescartado, actorId, this.estadoBorrador, this.estadoConfirmado],
    );
    return fila ?? null;
  }

  async listar(beneficiariaId: string, filtro: ListarFormulariosDto, actorId: string) {
    const condiciones = [
      "expediente.beneficiaria_id = $1::bigint",
      "f.estado_codigo <> $2",
    ];
    const parametros: unknown[] = [beneficiariaId, this.estadoDescartado];
    if (filtro.cursor) {
      parametros.push(filtro.cursor);
      condiciones.push(`f.id > $${parametros.length}::bigint`);
    }
    if (filtro.areaId) {
      parametros.push(filtro.areaId);
      condiciones.push(`tf.area_id = $${parametros.length}::bigint`);
    }
    if (filtro.tipo) {
      parametros.push(filtro.tipo);
      condiciones.push(`f.tipo = $${parametros.length}`);
    }
    const inicio = this.consultaAutorizadaSql(parametros.push(actorId)) + " AND";
    parametros.push(this.estadoBorrador, this.estadoConfirmado, filtro.limite + 1);
    return this.dataSource.query<FormularioAreaRow[]>(
      `${inicio} ${condiciones.join(" AND ")} ORDER BY f.id ASC LIMIT $${parametros.length}`,
      parametros,
    );
  }
  async obtener(id: string, manager?: EntityManager) {
    const adaptador = await this.adaptadores.buscarParaRegistro(id, manager);
    if (adaptador) return adaptador.get(id, manager);
    const executor = manager ?? this.dataSource.manager;
    const rows = await executor.query<FormularioAreaRow[]>(
      `${this.selectFormularioSql()} WHERE f.id=$1::bigint`,
      [id],
    );
    return rows[0] ?? null;
  }

  /** El alta exige permiso del área y expediente activo. Conserva la identidad declarada para esa atención. */
  async crear(beneficiariaId: string, entrada: CrearFormularioDto, actorId: string) {
    if (!admiteCaptura(entrada.tipo)) {
      throw new ForbiddenException("Esta variante todavía no admite creación en este flujo.");
    }
    const tipo = entrada.tipo;
    validarCamposDetalleFormulario(tipo, entrada.detalle);
    return this.dataSource.transaction(async (manager) => {
      const [caso] = await manager.query<Array<{
        id: string; nombre: string; nacimiento: string | null; documento: string | null;
        tipoDocumento: string | null; areaId: string; area: string; empleadoId: string;
      }>>(
        `SELECT e.id_expediente::text AS id,b.nombre,b.fecha_nac::text AS nacimiento,
                d.numero AS documento,d.tipo_documento AS "tipoDocumento",t.area_id::text AS "areaId",
                a.nombre_area AS area,u.id_empleado::text AS "empleadoId"
         FROM new_horizons.expediente e
         JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
         JOIN new_horizons.tipo_formulario t ON t.codigo=$2
         JOIN new_horizons.area a ON a.id_area=t.area_id
         JOIN new_horizons.usuario u ON u.id_usuario=$3::bigint AND u.activo
         LEFT JOIN LATERAL (
           SELECT doc.numero,doc.tipo_documento
           FROM new_horizons.v_documentos_beneficiaria_priorizados doc
           WHERE doc.beneficiaria_id=b.id_beneficiaria
           ORDER BY doc.prioridad,doc.id LIMIT 1
         ) d ON true
         WHERE e.beneficiaria_id=$1::bigint AND e.activo
         FOR UPDATE OF e`,
        [beneficiariaId, tipo, actorId],
      );
      if (!caso) return { estado: "SIN_EXPEDIENTE" as const };
      await this.exigirGestionEnArea(manager, actorId, caso.areaId, caso.area, false, "crear", caso.id);
      if (tipo === "GUARDERIA" || tipo === "LEGAL" || tipo === "SOCIAL") {
        const [inicial] = await manager.query(
          `SELECT 1 FROM new_horizons.ficha_atencion
           WHERE expediente_id=$1::bigint AND tipo='INICIAL' AND estado='CONFIRMADA' FOR SHARE`,
          [caso.id],
        );
        if (!inicial) {
          const mensaje = "Confirma primero la ficha inicial del expediente para guardar este borrador.";
          if (tipo === "GUARDERIA") throw new ErrorApi("DATOS_INVALIDOS", [
            { campo: "ninoId", mensaje },
          ]);
          throw new ErrorApi("FICHA_INICIAL_NO_CONFIRMADA");
        }
      }
      if (entrada.profesionalId !== caso.empleadoId)
        return { estado: "PROFESIONAL_NO_ENCONTRADO" as const };
      if (!(await this.estadoExiste(manager, this.estadoBorrador)))
        return { estado: "CATALOGO_ESTADO_NO_CONFIGURADO" as const };

      let nino: { id: string; nombre: string; nacimiento: string | null } | undefined;
      if (TIPOS_FORMULARIO[tipo].requiereNino) {
        [nino] = await manager.query(
          `SELECT nino_id::text AS id, nombre, fecha_nac::text AS nacimiento
           FROM new_horizons.nino
           WHERE nino_id=$1::bigint AND expediente_id=$2::bigint AND activo
           FOR SHARE`,
          [entrada.ninoId, caso.id],
        );
        if (!nino) throw new ForbiddenException("Se requiere un niño activo vinculado al expediente.");
      }

      if (tipo === "GUARDERIA") await this.validarCatalogosGuarderia(manager, entrada.detalle);
      await establecerActorAutenticado(manager, actorId, "Creación de formulario de área");
      const [ficha] = await manager.query<Array<{ id: string }>>(
        `INSERT INTO new_horizons.formulario_area(
           expediente_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por,
           nombre_atencion,fecha_nacimiento_atencion,documento_identificacion_atencion,tipo_documento_atencion,nino_id
         ) VALUES ($1::bigint,$2,$3,$4::timestamptz,$5::bigint,$6::bigint,$7,$8::date,$9,$10,$11::bigint)
         RETURNING id::text`,
        [caso.id, tipo, this.estadoBorrador, entrada.fechaAtencion, caso.empleadoId, actorId,
          nino ? nino.nombre : caso.nombre, nino ? nino.nacimiento : caso.nacimiento,
          nino ? null : caso.documento, nino ? null : caso.tipoDocumento, nino?.id ?? null],
      );
      const campos = Object.entries(entrada.detalle);
      // El esquema consolidado valida el tipo a partir de la cabecera del formulario.
      const columnas = ["formulario_id", ...campos.map(([campo]) => aSnakeCase(campo))];
      const valores = [ficha.id, ...campos.map(([, valor]) => valor)];
      await manager.query(
        `INSERT INTO new_horizons.${TIPOS_FORMULARIO[tipo].tabla} (${columnas.join(",")})
         VALUES (${valores.map((_, indice) => `$${indice + 1}`).join(",")})`,
        valores,
      );
      if (entrada.examenMental) await this.guardarExamenMental(manager, ficha.id, entrada.examenMental);
      const [formulario] = await manager.query<FormularioAreaRow[]>(
        `${this.selectFormularioSql()} WHERE f.id=$1::bigint`,
        [ficha.id],
      );
      return { estado: "CREADO" as const, formulario };
    });
  }
  /** Actualiza el contenido de un borrador propio o de una ficha con permiso personal de corrección. */
  async actualizar(id: string, entrada: ActualizarFormularioDto, actorId: string) {
    const motivo = entrada.motivo.trim();
    if (motivo.length < 3) {
      throw new ErrorApi("DATOS_INVALIDOS", [{ campo: "motivo", mensaje: "Indica el motivo de la edición." }]);
    }
    return this.dataSource.transaction(async (manager) => {
      const [cabecera] = await manager.query<Array<{
        tipo: string; estado: string; version: number; activo: boolean; areaId: string; area: string;
        capturadoPor: string; profesionalId: string;
      }>>(
        `SELECT f.tipo,f.estado_codigo AS estado,f.version,e.activo,t.area_id::text AS "areaId",
                a.nombre_area AS area,f.capturado_por::text AS "capturadoPor",
                f.profesional_id::text AS "profesionalId"
         FROM new_horizons.formulario_area f
         JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
         JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo
         JOIN new_horizons.area a ON a.id_area=t.area_id
         WHERE f.id=$1::bigint FOR UPDATE OF f,e`,
        [id],
      );
      if (!cabecera) return { estado: "NO_ENCONTRADO" as const };
      if (!admiteCaptura(cabecera.tipo)) {
        throw new ForbiddenException("Esta variante todavía no admite edición en este flujo.");
      }
      const confirmado = cabecera.estado === this.estadoConfirmado;
      if (!cabecera.activo || (!confirmado && cabecera.estado !== this.estadoBorrador)) {
        return { estado: "NO_ES_BORRADOR" as const };
      }
      await this.exigirGestionEnArea(manager, actorId, cabecera.areaId, cabecera.area, confirmado);
      if (confirmado && cabecera.tipo !== "LEGAL" && cabecera.tipo !== "SOCIAL") {
        throw new ForbiddenException("Esta variante todavía no admite corrección en este flujo.");
      }
      if (confirmado) await this.exigirCorreccionPersonal(manager, id, cabecera.areaId, actorId);
      if (!confirmado && cabecera.capturadoPor !== actorId) {
        throw new ForbiddenException("Solo la cuenta que capturó el borrador puede editarlo.");
      }
      if (cabecera.version !== entrada.version) return { estado: "CONFLICTO_VERSION" as const };
      if (entrada.profesionalId && entrada.profesionalId !== cabecera.profesionalId)
        return { estado: "PROFESIONAL_NO_ENCONTRADO" as const };

      const campos = Object.entries(entrada.detalle ?? {});
      const definicion = TIPOS_FORMULARIO[cabecera.tipo];
      validarCamposDetalleFormulario(cabecera.tipo, Object.fromEntries(campos));
      if (cabecera.tipo === "GUARDERIA") await this.validarCatalogosGuarderia(manager, entrada.detalle ?? {});
      if (entrada.examenMental && !cabecera.tipo.startsWith("PSICOLOGIA_")) {
        throw new ErrorApi("DATOS_INVALIDOS");
      }
      const consulta = `${this.selectFormularioSql()} WHERE f.id=$1::bigint`;
      if (confirmado && (cabecera.tipo === "LEGAL" || cabecera.tipo === "SOCIAL")) {
        const [actual] = await manager.query<FormularioAreaRow[]>(consulta, [id]);
        const detalle = Object.fromEntries(
          Object.entries(actual?.detalle ?? {}).map(([campo, valor]) => [aCamelCase(campo), valor]),
        );
        validarDetalleParaConfirmar(cabecera.tipo, { ...detalle, ...entrada.detalle });
      }

      await establecerActorAutenticado(manager, actorId, motivo);
      if (campos.length) {
        const asignaciones = campos.map(([campo], indice) => `${aSnakeCase(campo)}=$${indice + 2}`);
        await manager.query(
          `UPDATE new_horizons.${definicion.tabla} SET ${asignaciones.join(",")} WHERE formulario_id=$1::bigint`,
          [id, ...campos.map(([, valor]) => valor)],
        );
      }
      if (entrada.examenMental) await this.guardarExamenMental(manager, id, entrada.examenMental);
      await manager.query(
        `UPDATE new_horizons.formulario_area
         SET fecha_atencion=coalesce($2::timestamptz,fecha_atencion),motivo_cambio=$3
         WHERE id=$1::bigint`,
        [id, entrada.fechaAtencion ?? null, motivo],
      );
      const [formulario] = await manager.query<FormularioAreaRow[]>(consulta, [id]);
      return { estado: "ACTUALIZADO" as const, formulario };
    });
  }

  private async validarCatalogosGuarderia(manager: EntityManager, detalle: Record<string, unknown>) {
    for (const [campo, tabla, clave] of [
      ["etniaId", "etnia", "etnia_id"],
      ["escolaridadId", "nivel_estudio", "nivel_estudio_id"],
    ]) {
      const id = detalle[campo];
      if (id == null) continue;
      const filas = await manager.query(
        `SELECT 1 FROM new_horizons.${tabla} WHERE ${clave}=$1::bigint FOR KEY SHARE`,
        [id],
      );
      if (!filas.length) throw new ErrorApi("DATOS_INVALIDOS", [{
        campo: `detalle.${campo}`,
        mensaje: "La opción seleccionada no existe en el catálogo.",
      }]);
    }
  }

  private async guardarExamenMental(manager: EntityManager, id: string, examen: Record<string, unknown>) {
    const campos = Object.entries(examen);
    if (!campos.length) return;
    if (campos.some(([campo]) => !Object.hasOwn(CAMPOS_EXAMEN_MENTAL, campo))) {
      throw new ErrorApi("DATOS_INVALIDOS");
    }
    const columnas = campos.map(([campo]) => aSnakeCase(campo));
    const parametros = campos.map((_, i) => `$${i + 2}`);
    await manager.query(
      `INSERT INTO new_horizons.psicologia_examen_mental(formulario_id,${columnas.join(",")})
       VALUES ($1::bigint,${parametros.join(",")}) ON CONFLICT (formulario_id)
       DO UPDATE SET ${columnas.map(columna => `${columna}=EXCLUDED.${columna}`).join(",")}`,
      [id, ...campos.map(([, valor]) => valor)],
    );
  }

  private async exigirCorreccionPersonal(manager: EntityManager, fichaId: string, areaId: string, actorId: string) {
    const [autorizacion] = await manager.query<Array<{ id: string }>>(
      `SELECT id_autorizacion::text AS id FROM new_horizons.autorizacion_modificacion_ficha
       WHERE formulario_area_id=$1::bigint AND area_id=$2::bigint AND solicitante_usuario_id=$3::bigint
         AND estado='APROBADA' AND vence_en>clock_timestamp()
       ORDER BY vence_en DESC LIMIT 1 FOR SHARE`,
      [fichaId, areaId, actorId],
    );
    if (!autorizacion) throw new ForbiddenException("Se requiere autorización personal vigente para corregir.");
  }
  /** Confirma una variante validada y firma con la cuenta de la sesión, dentro del mismo bloqueo. */
  async confirmar(id: string, version: number, motivo: string, actorId: string) {
    if (motivo.length < 3) {
      throw new ErrorApi("DATOS_INVALIDOS", [{ campo: "motivo", mensaje: "Indica el motivo de confirmación." }]);
    }
    return this.dataSource.transaction(async (manager) => {
      const [cabecera] = await manager.query<Array<{
        tipo: string; estado: string; version: number; activo: boolean; areaId: string; area: string;
        capturadoPor: string; nombre: string | null; documento: string | null; nacimiento: string | null;
      }>>(
        `SELECT f.tipo,f.estado_codigo AS estado,f.version,e.activo,t.area_id::text AS "areaId",
                a.nombre_area AS area,f.capturado_por::text AS "capturadoPor",
                f.nombre_atencion AS nombre,f.documento_identificacion_atencion AS documento,
                f.fecha_nacimiento_atencion::text AS nacimiento
         FROM new_horizons.formulario_area f
         JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
         JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo
         JOIN new_horizons.area a ON a.id_area=t.area_id
         WHERE f.id=$1::bigint FOR UPDATE OF f,e`,
        [id],
      );
      if (!cabecera) return { estado: "NO_ENCONTRADO" as const };
      if (cabecera.capturadoPor !== actorId) {
        throw new ForbiddenException("La cuenta debe tener la ficha a su cargo para confirmarla.");
      }
      await this.exigirGestionEnArea(manager, actorId, cabecera.areaId, cabecera.area, false, "confirmar");
      if (!cabecera.activo || cabecera.estado !== this.estadoBorrador)
        return { estado: "YA_CONFIRMADO" as const };
      if (cabecera.version !== version)
        return { estado: "CONFLICTO_VERSION" as const };
      if (!admiteCaptura(cabecera.tipo)) {
        throw new ForbiddenException("Esta variante todavía no admite confirmación en este flujo.");
      }
      if (!(await this.estadoExiste(manager, this.estadoConfirmado)))
        return { estado: "CATALOGO_ESTADO_NO_CONFIGURADO" as const };

      const erroresIdentidad = [];
      if (!cabecera.nombre?.trim()) erroresIdentidad.push({
        campo: "nombreAtencion", mensaje: "Completa el nombre declarado en esta atención.",
      });
      if (cabecera.tipo === "SOCIAL" && !cabecera.documento?.trim()) erroresIdentidad.push({
        campo: "documentoIdentificacionAtencion", mensaje: "Completa el documento declarado en esta atención.",
      });
      if (erroresIdentidad.length) throw new ErrorApi("DATOS_INVALIDOS", erroresIdentidad);

      const consulta = `${this.selectFormularioSql()} WHERE f.id=$1::bigint`;
      const [actual] = await manager.query<FormularioAreaRow[]>(consulta, [id]);
      const detalle = Object.fromEntries(
        Object.entries(actual?.detalle ?? {}).map(([campo, valor]) => [aCamelCase(campo), valor]),
      );
      if (cabecera.tipo === "GUARDERIA") await validarConfirmacionGuarderia(manager, id);
      else if (cabecera.tipo === "LEGAL" || cabecera.tipo === "SOCIAL") validarDetalleParaConfirmar(cabecera.tipo, detalle);
      else if (cabecera.tipo === "MEDICINA_NINEZ" || cabecera.tipo === "MEDICINA_ADOLESCENTE" || cabecera.tipo === "MEDICINA_MUJER") {
        const [caso] = await manager.query(
          `WITH roles AS (${ROLES_VIGENTES_CASO_SQL.replaceAll(":actorId", "$2::bigint")})
           SELECT 1 FROM new_horizons.formulario_area f
           JOIN new_horizons.expediente expediente ON expediente.id_expediente=f.expediente_id
           JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo
           WHERE f.id=$1::bigint AND (f.nino_id IS NULL OR (
             EXISTS (SELECT 1 FROM new_horizons.nino WHERE nino_id=f.nino_id AND expediente_id=f.expediente_id AND activo)
             AND EXISTS (SELECT 1 FROM roles WHERE roles.id_area=t.area_id AND ${CASO_REFERIDO_Y_ASIGNADO_SQL})
           ))`, [id, actorId],
        );
        if (!caso) throw new ForbiddenException("Se requiere un niño activo, referido y asignado a Medicina.");
        validarDetalleMedicina(cabecera.tipo, detalle, cabecera.nacimiento);
      } else throw new ForbiddenException("La confirmación de esta variante requiere validar su contenido clínico.");
      await establecerActorAutenticado(manager, actorId, motivo);
      await manager.query(
        "UPDATE new_horizons.formulario_area SET estado_codigo=$2,motivo_cambio=$3 WHERE id=$1::bigint",
        [id, this.estadoConfirmado, motivo],
      );
      const [formulario] = await manager.query<FormularioAreaRow[]>(consulta, [id]);
      return { estado: "CONFIRMADO" as const, formulario };
    });
  }
  /** Solo la cuenta que capturó el borrador puede descartarlo con autorización de su área. */
  async descartar(id: string, version: number, motivo: string, actorId: string) {
    return this.dataSource.transaction(async (manager) => {
      await establecerActorAutenticado(manager, actorId, motivo);
      const [actual] = await manager.query<Array<{
        estado: string; version: number; capturadoPor: string; activo: boolean; area: string; areaId: string;
      }>>(
        `SELECT f.estado_codigo AS estado,f.version,f.capturado_por::text AS "capturadoPor",
                e.activo,a.nombre_area AS area,t.area_id::text AS "areaId"
         FROM new_horizons.formulario_area f
         JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
         JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo
         JOIN new_horizons.area a ON a.id_area=t.area_id
         WHERE f.id=$1::bigint FOR UPDATE OF f,e`,
        [id],
      );
      if (!actual) return { estado: "NO_ENCONTRADO" as const };
      if (actual.capturadoPor !== actorId) {
        throw new ForbiddenException("Solo la cuenta que capturó el borrador puede descartarlo.");
      }
      await this.exigirGestionEnArea(manager, actorId, actual.areaId, actual.area);
      if (!actual.activo || actual.estado !== this.estadoBorrador)
        return { estado: "NO_ES_BORRADOR" as const };
      if (actual.version !== version)
        return { estado: "CONFLICTO_VERSION" as const };
      if (!(await this.estadoExiste(manager, this.estadoDescartado)))
        return { estado: "CATALOGO_ESTADO_NO_CONFIGURADO" as const };
      await manager.query(
        `UPDATE new_horizons.formulario_area
         SET estado_codigo=$2,motivo_cambio=$3 WHERE id=$1::bigint`,
        [id, this.estadoDescartado, motivo],
      );
      const [formulario] = await manager.query<FormularioAreaRow[]>(
        `${this.selectFormularioSql()} WHERE f.id=$1::bigint`,
        [id],
      );
      return { estado: "DESCARTADO" as const, formulario };
    });
  }

  private async exigirGestionEnArea(manager: EntityManager, actorId: string, areaId: string, area: string, corregir = false, operacionGuarderia = "editar", expedienteAltaId: string | null = null) {
    const recursos: Readonly<Record<string, string>> = {
      Medicina: "fichas_medicas",
      "Psicología": "fichas_psicologicas",
      Legal: "fichas_legales",
      "Trabajo Social": "fichas_sociales",
    };
    const [permiso] = await manager.query<Array<{ autorizado: boolean }>>(
      `WITH roles AS (
         SELECT e.rol_id FROM new_horizons.usuario u
         JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado
         WHERE u.id_usuario=$1::bigint AND u.activo
         UNION
         SELECT a.rol_id FROM new_horizons.usuario_rol_asignacion a
         JOIN new_horizons.usuario u ON u.id_usuario=a.usuario_id AND u.activo
         WHERE a.usuario_id=$1::bigint AND a.area_id=$2::bigint AND a.revocado_en IS NULL
           AND a.vigente_desde<=CURRENT_TIMESTAMP
           AND (a.vigente_hasta IS NULL OR a.vigente_hasta>CURRENT_TIMESTAMP)
       )
       SELECT EXISTS (
         SELECT 1 FROM roles
         JOIN new_horizons.rol r ON r.id_rol=roles.rol_id AND r.id_area=$2::bigint
         JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=r.id_rol
         JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
         JOIN new_horizons.recursos rec ON rec.id_recursos=rp.id_recursos
         WHERE ((p.tipo_permisos='gestionar' AND rec.tipo_recursos IN ('fichas_area',$3))
           OR ($4='Guardería' AND p.tipo_permisos=$6 AND rec.tipo_recursos='fichas_guarderia'))
           AND ($7::bigint IS NULL OR NOT starts_with(r.tipo_rol::text, 'coordinador_') OR EXISTS (
             SELECT 1 FROM new_horizons.asignacion_expediente ae
             JOIN new_horizons.usuario u ON u.id_empleado=ae.empleado_id
             WHERE u.id_usuario=$1::bigint AND ae.expediente_id=$7::bigint
               AND ae.area_id=$2::bigint AND ae.fecha_inicio<=CURRENT_TIMESTAMP
               AND (ae.fecha_fin IS NULL OR ae.fecha_fin>CURRENT_TIMESTAMP)
           ))
           AND (NOT $5::boolean OR EXISTS (
             SELECT 1 FROM new_horizons.rol_permisos_por_recurso cp
             JOIN new_horizons.permisos pc ON pc.id_permisos=cp.id_permisos
             JOIN new_horizons.recursos rc ON rc.id_recursos=cp.id_recursos
             WHERE cp.id_rol=r.id_rol AND pc.tipo_permisos='corregir' AND rc.tipo_recursos='registros_area'
           ))
       ) AS autorizado`,
      [actorId, areaId, recursos[area] ?? null, area, corregir, operacionGuarderia, expedienteAltaId],
    );
    if (permiso?.autorizado !== true) throw new ForbiddenException("Se requiere autorización vigente del área.");
  }
  /** La solicitud queda vinculada a la cuenta y al área de la ficha persistida. */
  async solicitarCorreccion(id: string, motivo: string, actorId: string) {
    this.validarMotivoCorreccion(motivo);
    return this.dataSource.transaction(async (manager) => {
      const [caso] = await manager.query<Array<{ id: string }>>(
        `WITH roles AS (${ROLES_VIGENTES_CASO_SQL.replaceAll(":actorId", "$2::bigint")})
         SELECT f.id::text FROM new_horizons.formulario_area f
         JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo
         JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id AND e.activo
         WHERE f.id=$1::bigint AND f.tipo IN ('LEGAL','SOCIAL') AND f.estado_codigo=$3
           AND EXISTS (
             SELECT 1 FROM roles
             JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=roles.rol_id
             JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
             JOIN new_horizons.recursos rec ON rec.id_recursos=rp.id_recursos
             WHERE roles.id_area=t.area_id AND p.tipo_permisos='solicitar_correccion' AND rec.tipo_recursos='correcciones'
               AND (f.profesional_id=roles.id_empleado OR EXISTS (
                 SELECT 1 FROM new_horizons.asignacion_expediente ae
                 WHERE ae.expediente_id=e.id_expediente AND ae.area_id=t.area_id AND ae.empleado_id=roles.id_empleado
                   AND ae.fecha_inicio<=CURRENT_TIMESTAMP AND (ae.fecha_fin IS NULL OR ae.fecha_fin>CURRENT_TIMESTAMP)
               ))
           ) FOR UPDATE OF f`,
        [id, actorId, this.estadoConfirmado],
      );
      if (!caso) throw new ForbiddenException("No se autorizó la solicitud para esta ficha.");
      const [pendiente] = await manager.query<Array<{ id: string }>>(
        `SELECT id_autorizacion::text AS id FROM new_horizons.autorizacion_modificacion_ficha
         WHERE formulario_area_id=$1::bigint AND solicitante_usuario_id=$2::bigint
           AND (estado='PENDIENTE' OR (estado='APROBADA' AND vence_en>clock_timestamp()))`,
        [id, actorId],
      );
      if (pendiente) throw new ConflictException("Ya existe una solicitud pendiente o una autorización vigente.");
      await establecerActorAutenticado(manager, actorId, motivo);
      const [solicitud] = await manager.query<Array<{ id: string; estado: string }>>(
        `INSERT INTO new_horizons.autorizacion_modificacion_ficha
           (formulario_area_id,solicitante_usuario_id,estado,motivo_solicitud)
         VALUES ($1::bigint,$2::bigint,'PENDIENTE',$3)
         RETURNING id_autorizacion::text AS id,estado`,
        [id, actorId, motivo],
      );
      return solicitud;
    });
  }

  /** La coordinación del ámbito resuelve la solicitud. PostgreSQL determina las 24 horas. */
  async resolverCorreccion(id: string, operacion: "aprobar" | "revocar", motivo: string, actorId: string) {
    this.validarMotivoCorreccion(motivo);
    const aprobar = operacion === "aprobar";
    return this.dataSource.transaction(async (manager) => {
      const [autorizacion] = await manager.query<Array<{ id: string; estado: string }>>(
        `WITH roles AS (${ROLES_VIGENTES_CASO_SQL.replaceAll(":actorId", "$2::bigint")})
         SELECT x.id_autorizacion::text AS id,x.estado
         FROM new_horizons.autorizacion_modificacion_ficha x
         WHERE x.id_autorizacion=$1::bigint AND x.formulario_area_id IS NOT NULL
           AND EXISTS (
             SELECT 1 FROM roles
             JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=roles.rol_id
             JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
             JOIN new_horizons.recursos rec ON rec.id_recursos=rp.id_recursos
             JOIN new_horizons.coordinacion_usuario c ON c.usuario_id=$2::bigint
               AND c.area_id=roles.id_area AND c.revocado_en IS NULL
             WHERE roles.id_area=x.area_id AND p.tipo_permisos=$3 AND rec.tipo_recursos='correcciones'
           ) FOR UPDATE OF x`,
        [id, actorId, operacion],
      );
      if (!autorizacion) throw new ForbiddenException("No se autorizó la operación para esta corrección.");
      if (autorizacion.estado !== (aprobar ? "PENDIENTE" : "APROBADA"))
        throw new ConflictException("La solicitud ya cambió de estado.");
      await establecerActorAutenticado(manager, actorId, motivo);
      const [resuelta] = await manager.query<Array<{ id: string; estado: string; venceEn: Date | null }>>(
        `WITH resultado AS (
           UPDATE new_horizons.autorizacion_modificacion_ficha
           SET estado=$2::text,
               motivo_resolucion=CASE WHEN $2::text='APROBADA' THEN $3 ELSE motivo_resolucion END
           WHERE id_autorizacion=$1::bigint
           RETURNING id_autorizacion,estado,vence_en
         )
         SELECT id_autorizacion::text AS id,estado,vence_en AS "venceEn" FROM resultado`,
        [id, aprobar ? "APROBADA" : "REVOCADA", motivo],
      );
      return resuelta;
    });
  }

  private validarMotivoCorreccion(motivo: string) {
    if (motivo.length < 3 || motivo.length > 500) {
      throw new ErrorApi("DATOS_INVALIDOS", [{ campo: "motivo", mensaje: "Indica el motivo de la operación." }]);
    }
  }

  async tipos(actorId: string) {
    const roles = ROLES_VIGENTES_CASO_SQL.replaceAll(":actorId", "$1::bigint");
    return this.dataSource.query<
      Array<{
        codigo: string;
        descripcion: string;
        areaId: string;
        area: string;
      }>
    >(
      `WITH roles AS (${roles})
       SELECT tf.codigo,tf.descripcion,tf.area_id::text AS "areaId",
              a.nombre_area AS area
       FROM new_horizons.tipo_formulario tf
       JOIN new_horizons.area a ON a.id_area=tf.area_id
       WHERE EXISTS (
         SELECT 1 FROM roles
         JOIN new_horizons.rol r ON r.id_rol=roles.rol_id AND r.id_area=tf.area_id
         JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=r.id_rol
         JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
         JOIN new_horizons.recursos rec ON rec.id_recursos=rp.id_recursos
         WHERE (
           (p.tipo_permisos='gestionar' AND rec.tipo_recursos IN (
             'fichas_area',
             CASE a.nombre_area
               WHEN 'Medicina' THEN 'fichas_medicas'
               WHEN 'Psicología' THEN 'fichas_psicologicas'
               WHEN 'Legal' THEN 'fichas_legales'
               WHEN 'Trabajo Social' THEN 'fichas_sociales'
             END
           ))
           OR (a.nombre_area='Guardería' AND p.tipo_permisos='crear'
             AND rec.tipo_recursos='fichas_guarderia')
         )
       )
       ORDER BY a.nombre_area,tf.codigo`,
      [actorId],
    );
  }

  async estados() {
    return this.dataSource.query<
      Array<{ codigo: string; descripcion: string }>
    >(
      `SELECT codigo,descripcion FROM new_horizons.estado_formulario
       WHERE codigo IN ($1,$2,$3) ORDER BY codigo`,
      [this.estadoBorrador, this.estadoConfirmado, this.estadoDescartado],
    );
  }

  configuracionEstados() {
    return {
      borrador: this.estadoBorrador,
      confirmado: this.estadoConfirmado,
      descartado: this.estadoDescartado,
    };
  }
}
