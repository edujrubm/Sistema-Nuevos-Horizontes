import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { auditedTransaction } from "../../../common/database/audited-transaction";
import { UsuarioAutenticado } from "../../seguridad/guards/jwt-auth.guard";
import { DescargaAutorizacionRepository } from "./descarga-autorizacion.repository";
import { RegistroAreaRepository } from "../../../common/registros-area/registro-area.repository";
import { ErrorApi } from "../../../common/errors/error-api";
import { DocumentoArea } from "../entities/documento-area.entity";
import { DocumentosListaDto } from "../documentos-lista.dto";
import { TransicionDto } from "../../../common/dto/version.dto";
import { AreaFormularioEntity } from "../../formularios/shared/entities/formulario-catalogos.entity";
import { FormularioAreaEntity } from "../../formularios/shared/entities/formulario-area.entity";

/** CRUD tipado y proyecciones complejas; nunca entrega la clave privada a HTTP. */
@Injectable()
export class DocumentosRepository {
  constructor(
    readonly repo: RegistroAreaRepository,
    readonly data: DataSource,
    readonly autorizacion: DescargaAutorizacionRepository,
  ) {}
  documento(id: string, manager = this.data.manager, lock = false) {
    return manager.getRepository(DocumentoArea).findOne({
      where: { id },
      ...(lock ? { lock: { mode: "pessimistic_write" as const } } : {}),
    });
  }
  async areaNombre(id: string, manager = this.data.manager) {
    return (
      await manager
        .getRepository(AreaFormularioEntity)
        .findOne({ where: { id } })
    )?.nombre;
  }
  inscrito(ninoId: string, manager = this.data.manager) {
    if (!ninoId || !process.env.FORM_CONFIRMED_STATE_CODE)
      return Promise.resolve(false);
    return manager.getRepository(FormularioAreaEntity).exists({
      where: {
        ninoId,
        tipo: "GUARDERIA",
        estadoCodigo: process.env.FORM_CONFIRMED_STATE_CODE,
      },
    });
  }
  async contexto(id: string, formulariosAutorizados: string[], areasAutorizadas: string[]) {
    const formularios = await this.repo.data.query(
      `SELECT f.id::text, f.tipo, t.area_id::text AS "areaId", f.estado_codigo AS "estadoCodigo", f.nino_id::text AS "ninoId", f.fecha_atencion AS "fechaAtencion"
      FROM new_horizons.formulario_area f JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
      WHERE e.beneficiaria_id=$1 AND f.id=ANY($2::bigint[]) AND (f.tipo<>'GUARDERIA' OR EXISTS(SELECT 1 FROM new_horizons.formulario_area i WHERE i.nino_id=f.nino_id AND i.tipo='GUARDERIA' AND i.estado_codigo=$3)) ORDER BY f.id DESC`,
      [id, formulariosAutorizados, process.env.FORM_CONFIRMED_STATE_CODE || "CONFIRMADO"],
    );
    const [resumen] = await this.repo.data.query(
      `SELECT count(*)::int AS "versionesConservadas", COALESCE(sum(tamano_bytes),0)::text AS "tamanoBytes",
      count(*) FILTER(WHERE anulado_en IS NULL AND NOT EXISTS(SELECT 1 FROM new_horizons.documento_area h WHERE h.documento_anterior_id=d.id))::int AS "documentosActivos",
      count(*) FILTER(WHERE anulado_en IS NOT NULL AND NOT EXISTS(SELECT 1 FROM new_horizons.documento_area h WHERE h.documento_anterior_id=d.id))::int AS "documentosAnulados"
      FROM new_horizons.documento_area d JOIN new_horizons.expediente e ON e.id_expediente=d.expediente_id WHERE e.beneficiaria_id=$1::bigint AND d.area_id=ANY($2::bigint[])`,
      [id, areasAutorizadas],
    );
    const categorias = await this.repo.data.query(
      "SELECT DISTINCT categoria FROM new_horizons.documento_area d JOIN new_horizons.expediente e ON e.id_expediente=d.expediente_id WHERE e.beneficiaria_id=$1::bigint AND d.area_id=ANY($2::bigint[]) ORDER BY categoria",
      [id, areasAutorizadas],
    );
    return {
      formularios,
      resumen,
      categorias: categorias.map((x: { categoria: string }) => x.categoria),
    };
  }
  async listar(id: string, q: DocumentosListaDto, areasAutorizadas: string[]) {
    const where = `FROM new_horizons.documento_area d
    JOIN new_horizons.expediente e ON e.id_expediente=d.expediente_id
    WHERE e.beneficiaria_id=$1::bigint AND d.area_id=ANY($2::bigint[])
    AND ($3::text IS NULL OR strpos(lower(COALESCE(d.nombre_documento,'')||' '||d.categoria),lower($3))>0)
    AND ($4::text IS NULL OR d.categoria=$4)
    AND ($5::text IS NULL OR ($5='ANULADO' AND d.anulado_en IS NOT NULL) OR ($5='VIGENTE' AND d.anulado_en IS NULL))
    AND (NOT $6::boolean OR NOT EXISTS(SELECT 1 FROM new_horizons.documento_area h WHERE h.documento_anterior_id=d.id))`;
    const pagina = q.pagina || 1,
      limite = q.limite || 20,
      args = [
        id,
        areasAutorizadas,
        q.buscar?.trim() || null,
        q.categoria || null,
        q.estado || null,
        q.ultimas === "true",
      ];
    const r = await this.repo.pagina(
      `SELECT d.* ${where} ORDER BY d.cargado_en DESC,d.id DESC LIMIT $7 OFFSET $8`,
      [...args, limite, (pagina - 1) * limite],
      `SELECT count(*)::int AS total ${where}`,
      args,
    );
    return {
      datos: r.filas,
      pagina,
      limite,
      total: r.total,
    };
  }
  async versiones(id: string) {
    const rows = await this.repo.data.query(
      `WITH RECURSIVE anc AS (SELECT id,documento_anterior_id FROM new_horizons.documento_area WHERE id=$1 UNION SELECT d.id,d.documento_anterior_id FROM new_horizons.documento_area d JOIN anc ON d.id=anc.documento_anterior_id), raiz AS (SELECT id FROM anc WHERE documento_anterior_id IS NULL), cadena AS (SELECT d.* FROM new_horizons.documento_area d JOIN raiz r ON r.id=d.id UNION SELECT d.* FROM new_horizons.documento_area d JOIN cadena c ON d.documento_anterior_id=c.id) SELECT cadena.*,(SELECT r.motivo FROM new_horizons.revision_registro r WHERE r.tabla='documento_area' AND r.registro_id=cadena.id::text AND r.operacion='INSERT' ORDER BY r.id LIMIT 1) AS motivo_cambio,
     (SELECT e.nombre FROM new_horizons.usuario u JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado WHERE u.id_usuario=cadena.cargado_por) AS autor_nombre
     FROM cadena JOIN new_horizons.documento_area origen ON origen.id=$1 AND origen.expediente_id=cadena.expediente_id AND origen.area_id=cadena.area_id ORDER BY cadena.version_documento DESC`,
      [id],
    );
    return {
      datos: rows,
      total: rows.length,
    };
  }
  async anular(id: string, dto: TransicionDto, usuario: UsuarioAutenticado) {
    return auditedTransaction(this.data, dto.motivo, async (manager, actor) => {
      await this.autorizacion.exigir(id, usuario, "anular", manager);
      const actual = await this.documento(id, manager, true);
      if (!actual) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
      await this.autorizacion.exigir(id, usuario, "anular", manager);
      if (actual.anulado_en) throw new ErrorApi("DOCUMENTO_ANULADO");
      this.repo.version(actual.version_registro, dto.version);
      await manager
        .getRepository(DocumentoArea)
        .createQueryBuilder()
        .update()
        .set({
          anulado_en: () => "now()",
          anulado_por: actor,
          motivo_anulacion: dto.motivo,
        })
        .where({ id })
        .execute();
      return (await this.documento(id, manager))!;
    }, usuario.id_usuario);
  }
}
