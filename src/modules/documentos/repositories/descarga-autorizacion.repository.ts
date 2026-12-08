import { Injectable, ForbiddenException } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import { UsuarioAutenticado } from "../../seguridad/guards/jwt-auth.guard";

/** La capacidad, el área y el caso se resuelven juntos, nunca desde parámetros del cliente. */
@Injectable()
export class DescargaAutorizacionRepository {
  constructor(private readonly data: DataSource) {}

  private consulta(origen: string, filtro: string, proyeccion: string) {
    return `
      WITH roles AS (
        SELECT r.id_rol, r.id_area FROM new_horizons.usuario u
        JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado
        JOIN new_horizons.rol r ON r.id_rol=e.rol_id
        WHERE u.id_usuario=$1::bigint AND u.activo
        UNION
        SELECT r.id_rol, r.id_area FROM new_horizons.usuario_rol_asignacion a
        JOIN new_horizons.rol r ON r.id_rol=a.rol_id AND r.id_area IS NOT DISTINCT FROM a.area_id
        JOIN new_horizons.usuario u ON u.id_usuario=a.usuario_id AND u.activo
        WHERE a.usuario_id=$1::bigint AND a.revocado_en IS NULL
          AND a.vigente_desde<=CURRENT_TIMESTAMP
          AND (a.vigente_hasta IS NULL OR a.vigente_hasta>CURRENT_TIMESTAMP)
      )
      SELECT DISTINCT ${proyeccion}
        FROM ${origen}

        JOIN new_horizons.area ar ON ar.id_area=o.area_id
        JOIN roles r ON true
        JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=r.id_rol
        JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
        JOIN new_horizons.recursos re ON re.id_recursos=rp.id_recursos
        WHERE ${filtro} AND p.tipo_permisos=$4
          AND ($4 NOT IN ('gestionar','anular') OR EXISTS (
            SELECT 1 FROM new_horizons.expediente vigente
            WHERE vigente.id_expediente=o.expediente_id AND vigente.activo
          ))
          AND (re.tipo_recursos=CASE $4 WHEN 'descargar' THEN 'documentos_todas_areas' WHEN 'consultar' THEN 'expediente_completo' END OR (
            (re.tipo_recursos=CASE WHEN $4='anular' THEN 'registros_area' ELSE 'documentos_area' END OR ($4 IN ('consultar','gestionar') AND re.tipo_recursos=CASE ar.nombre_area
              WHEN 'Medicina' THEN 'documentos_medicos'
              WHEN 'Psicología' THEN 'documentos_psicologicos'
              WHEN 'Legal' THEN 'documentos_legales'
              WHEN 'Trabajo Social' THEN 'documentos_sociales'
            END)) AND r.id_area=o.area_id
            AND (EXISTS (
              SELECT 1 FROM new_horizons.formulario_area propio
              JOIN new_horizons.tipo_formulario tipo ON tipo.codigo=propio.tipo
              WHERE propio.expediente_id=o.expediente_id AND tipo.area_id=o.area_id
                AND propio.profesional_id=$3::bigint AND propio.estado_codigo<>'DESCARTADO'
            ) OR EXISTS (
              SELECT 1 FROM new_horizons.asignacion_expediente ae
              WHERE ae.expediente_id=o.expediente_id AND ae.area_id=o.area_id
                AND ae.empleado_id=$3::bigint AND ae.fecha_inicio<=CURRENT_TIMESTAMP
                AND (ae.fecha_fin IS NULL OR ae.fecha_fin>CURRENT_TIMESTAMP)
            ))
          ))
      `;
  }

  formularios(beneficiariaId: string, usuario: UsuarioAutenticado, operacion: "consultar" | "gestionar" = "consultar") {
    const consulta = this.consulta(
      "(SELECT f.id,f.expediente_id,t.area_id FROM new_horizons.formulario_area f JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo WHERE f.estado_codigo<>'DESCARTADO') o JOIN new_horizons.expediente e ON e.id_expediente=o.expediente_id",
      "e.beneficiaria_id=$2::bigint",
      'o.id::text AS id, ar.nombre_area AS area',
    );
    return this.data.query<Array<{ id: string; area: string }>>(consulta, [
      usuario.id_usuario, beneficiariaId, usuario.id_empleado, operacion,
    ]);
  }

  areas(beneficiariaId: string, usuario: UsuarioAutenticado, operacion: "consultar" | "anular" = "consultar") {
    const consulta = this.consulta(
      "new_horizons.documento_area o JOIN new_horizons.expediente e ON e.id_expediente=o.expediente_id",
      "e.beneficiaria_id=$2::bigint",
      'o.area_id::text AS id, ar.nombre_area AS area',
    );
    return this.data.query<Array<{ id: string; area: string }>>(consulta, [
      usuario.id_usuario, beneficiariaId, usuario.id_empleado, operacion,
    ]);
  }
  async exigirCarga(formularioId: string, beneficiariaId: string, usuario: UsuarioAutenticado, conexion: DataSource | EntityManager = this.data) {
    const consulta = this.consulta(
      "(SELECT f.id,f.expediente_id,t.area_id FROM new_horizons.formulario_area f JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo WHERE f.estado_codigo<>'DESCARTADO') o JOIN new_horizons.expediente e ON e.id_expediente=o.expediente_id",
      "o.id=$2::bigint AND e.beneficiaria_id=$5::bigint AND e.activo",
      "TRUE AS autorizado",
    );
    const [resultado] = await conexion.query<Array<{ autorizado: boolean }>>(consulta, [
      usuario.id_usuario, formularioId, usuario.id_empleado, "gestionar", beneficiariaId,
    ]);
    if (resultado?.autorizado !== true) throw new ForbiddenException("No tiene permiso para cargar en este formulario");
  }

  async exigir(
    documentoId: string,
    usuario: UsuarioAutenticado,
    operacion: "descargar" | "consultar" | "anular" = "descargar",
    conexion: DataSource | EntityManager = this.data,
  ): Promise<void> {
    const consulta = this.consulta(
      "new_horizons.documento_area o",
      "o.id=$2::bigint",
      "TRUE AS autorizado",
    );
    const [resultado] = await conexion.query<Array<{ autorizado: boolean }>>(consulta, [
      usuario.id_usuario, documentoId, usuario.id_empleado, operacion,
    ]);
    if (resultado?.autorizado !== true) throw new ForbiddenException("No tiene permiso para esta operación documental");
  }
}
