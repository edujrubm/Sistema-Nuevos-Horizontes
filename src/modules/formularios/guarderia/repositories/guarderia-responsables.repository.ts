import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import { ErrorApi } from "../../../../common/errors/error-api";
import { auditedTransaction } from "../../../../common/database/audited-transaction";
import { ListaDto } from "../../../../common/dto/pagina.dto";
import { ExpedienteEntity } from "../../../beneficiarias";
import { UsuarioAutenticado } from "../../../seguridad/guards/jwt-auth.guard";
import { GuarderiaResponsable } from "../entities/guarderia-responsable.entity";
import { GuardarResponsableGuarderiaDto } from "../dto/responsable-guarderia.dto";

@Injectable()
export class GuarderiaResponsablesRepository {
  constructor(private readonly data: DataSource) {}
  /** Resuelve el expediente, la ficha infantil y una capacidad vigente del mismo ámbito. */
  private async ficha(
    manager: EntityManager,
    beneficiariaId: string,
    id: string,
    usuario: UsuarioAutenticado,
    bloquear = false,
  ) {
    const expediente = await manager
      .getRepository(ExpedienteEntity)
      .findOne({
        where: { beneficiariaId },
        ...(bloquear ? { lock: { mode: "pessimistic_read" as const } } : {}),
      });
    if (!expediente) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
    const [ficha] = await manager.query<Array<{
      id: string;
      ninoId: string | null;
      areaId: string;
      estadoCodigo: string;
      version: number;
    }>>(
      `SELECT f.id::text, f.nino_id::text AS "ninoId", t.area_id::text AS "areaId",
              f.estado_codigo AS "estadoCodigo", f.version
       FROM new_horizons.formulario_area f
       JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo
       WHERE f.id=$1::bigint AND f.expediente_id=$2::bigint AND f.tipo='GUARDERIA'
       ${bloquear ? "FOR UPDATE OF f" : ""}`,
      [id, expediente.id],
    );
    if (!ficha?.ninoId) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
    const [permisos] = await manager.query<Array<{ gestionar: boolean; consultar: boolean; inscrito: boolean }>>(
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
       SELECT coalesce(bool_or(p.tipo_permisos='gestionar'),false) AS gestionar,
              coalesce(bool_or(
                p.tipo_permisos='consultar' AND EXISTS (
                  SELECT 1 FROM new_horizons.rol_permisos_por_recurso acceso_cui
                  JOIN new_horizons.permisos accion_cui ON accion_cui.id_permisos=acceso_cui.id_permisos
                  JOIN new_horizons.recursos recurso_cui ON recurso_cui.id_recursos=acceso_cui.id_recursos
                  WHERE acceso_cui.id_rol=r.id_rol AND accion_cui.tipo_permisos='consultar'
                    AND recurso_cui.tipo_recursos='cui_responsables'
                )
              ),false) AS consultar,
              EXISTS (
                SELECT 1 FROM new_horizons.nino n
                JOIN new_horizons.ficha_guarderia g ON g.formulario_id=$5::bigint
                WHERE n.nino_id=$3::bigint AND n.expediente_id=$4::bigint AND n.activo
              ) AS inscrito
       FROM roles
       JOIN new_horizons.rol r ON r.id_rol=roles.rol_id AND r.id_area=$2::bigint
       JOIN new_horizons.area ar ON ar.id_area=r.id_area AND ar.nombre_area='Guardería'
       JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=r.id_rol
       JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
       JOIN new_horizons.recursos rec ON rec.id_recursos=rp.id_recursos
         AND rec.tipo_recursos='responsables_guarderia'`,
      [usuario?.id_usuario ?? null, ficha.areaId, ficha.ninoId, expediente.id, ficha.id],
    );
    const gestionar = permisos?.gestionar === true;
    const consultar = permisos?.consultar === true;
    if (!permisos?.inscrito || (!gestionar && (bloquear || !consultar))) {
      throw new ErrorApi("AREA_NO_AUTORIZADA");
    }
    const borrador = ficha.estadoCodigo === (process.env.FORM_DRAFT_STATE_CODE || "BORRADOR");
    const confirmada = ficha.estadoCodigo === (process.env.FORM_CONFIRMED_STATE_CODE || "CONFIRMADO");
    if (!expediente.activo || !(confirmada || (gestionar && borrador))) {
      throw new ErrorApi("ESTADO_NO_PERMITIDO");
    }
    return { ficha, expediente, gestionar };
  }
  listar(beneficiariaId: string, id: string, filtro: ListaDto, usuario: UsuarioAutenticado) {
    return this.data.transaction("REPEATABLE READ", async (manager) => {
      const { ficha, gestionar } = await this.ficha(manager, beneficiariaId, id, usuario);
      const [datos, total] = await manager
        .getRepository(GuarderiaResponsable)
        .findAndCount({
          where: { formularioId: id },
          select: gestionar ? undefined : { nombre: true, cui: true, relacion: true, telefono: true },
          order: { id: "ASC" },
          skip: (filtro.pagina - 1) * filtro.limite,
          take: filtro.limite,
        });
      return {
        datos: gestionar ? datos : datos.map(({ nombre, cui, relacion, telefono }) => ({ nombre, cui, relacion, telefono })),
        total,
        pagina: filtro.pagina,
        limite: filtro.limite,
        ...(gestionar ? { version: ficha.version } : {}),
      };
    });
  }
  /** El bloqueo y la versión impiden sobrescribir otra captura de la ficha. */
  guardar(
    beneficiariaId: string,
    id: string,
    input: GuardarResponsableGuarderiaDto,
    usuario: UsuarioAutenticado,
    responsableId?: string,
  ) {
    if (!usuario?.id_usuario) throw new ErrorApi("AREA_NO_AUTORIZADA");
    return auditedTransaction(this.data, input.motivo, async (manager) => {
      const { ficha, expediente } = await this.ficha(
        manager,
        beneficiariaId,
        id,
        usuario,
        true,
      );
      const borrador = process.env.FORM_DRAFT_STATE_CODE;
      if (!borrador) throw new ErrorApi("CONFIGURACION_INCOMPLETA");
      if (!expediente.activo || ficha.estadoCodigo !== borrador)
        throw new ErrorApi("ESTADO_NO_PERMITIDO");
      if (ficha.version !== input.version)
        throw new ErrorApi("VERSION_DESACTUALIZADA");
      const repo = manager.getRepository(GuarderiaResponsable);
      const anterior = responsableId
        ? await repo.findOneBy({ id: responsableId, formularioId: id })
        : null;
      if (responsableId && !anterior)
        throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
      const campos = {
        nombre: input.nombre,
        cui: input.cui,
        relacion: input.relacion,
        telefono: input.telefono,
      };
      if (
        anterior &&
        Object.entries(campos).every(
          ([key, value]) => anterior[key as keyof typeof campos] === value,
        )
      )
        throw new ErrorApi("SOLICITUD_SIN_CAMBIOS");
      const responsable = await repo.save(
        repo.create({
          ...anterior,
          ...campos,
          formularioId: id,
          actualizadoEn: new Date(),
        }),
      );
      // El trigger existente versiona la cabecera y audita en esta misma transacción.
      const [actual] = await manager.query<Array<{ version: number }>>(
        "SELECT version FROM new_horizons.formulario_area WHERE id=$1::bigint",
        [id],
      );
      return {
        responsable: await repo.findOneByOrFail({
          id: responsable.id,
          formularioId: id,
        }),
        version: actual.version,
      };
    }, usuario.id_usuario);
  }
}
