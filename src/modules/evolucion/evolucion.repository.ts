import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";

import { auditedTransaction } from "../../common/database/audited-transaction";
import { ExpedienteEntity } from "../beneficiarias";
import { NinoEntity } from "../ninos/entities/nino.entity";
import {
  AreaFormularioEntity,
  ProfesionalFormularioEntity,
} from "../formularios/shared/entities/formulario-catalogos.entity";
import { ListaDto } from "../../common/dto/pagina.dto";
import { EntradaEvolutivaEntity } from "./entities/entrada-evolutiva.entity";
import { TipoAccionEvolutivaEntity } from "./entities/tipo-accion-evolutiva.entity";

/** Centraliza la persistencia y las proyecciones de la hoja evolutiva. */
@Injectable()
export class EvolucionRepository {
  constructor(readonly data: DataSource) {}

  transaction<T>(
    motivo: string,
    trabajo: (manager: EntityManager, actor: string) => Promise<T>,
  ) {
    return auditedTransaction(this.data, motivo, trabajo);
  }

  async expedienteDeBeneficiaria(
    beneficiariaId: string,
    manager = this.data.manager,
  ) {
    return manager
      .getRepository(ExpedienteEntity)
      .findOne({ where: { beneficiariaId } });
  }

  async areaPorNombre(nombre: string, manager = this.data.manager) {
    return manager
      .getRepository(AreaFormularioEntity)
      .findOne({ where: { nombre } });
  }

  async areaPorId(id: string, manager = this.data.manager) {
    return manager
      .getRepository(AreaFormularioEntity)
      .findOne({ where: { id } });
  }

  async ninoDelExpediente(
    id: string,
    expedienteId: string,
    manager = this.data.manager,
  ) {
    return manager
      .getRepository(NinoEntity)
      .findOne({ where: { id, expedienteId, activo: true } });
  }

  async tipoAccionActivo(codigo: string, manager = this.data.manager) {
    return manager
      .getRepository(TipoAccionEvolutivaEntity)
      .findOne({ where: { codigo, activo: true } });
  }

  profesionalExiste(id: string, manager = this.data.manager) {
    return manager
      .getRepository(ProfesionalFormularioEntity)
      .exists({ where: { id } });
  }

  /** Lista y cuenta usando la misma instantánea de PostgreSQL. */
  listar(
    expedienteId: string,
    areaId: string,
    ninoId: string | undefined,
    pagina: number,
    limite: number,
  ) {
    return this.data.transaction("REPEATABLE READ", async (manager) => {
      const consulta = this.consultaPresentacion(manager)
        .where("entrada.expedienteId = :expedienteId", { expedienteId })
        .andWhere("entrada.areaId = :areaId", { areaId });
      if (ninoId) consulta.andWhere("entrada.ninoId = :ninoId", { ninoId });
      const total = await consulta.getCount();
      const datos = await consulta
        .orderBy("entrada.fechaAtencion", "ASC")
        .addOrderBy("entrada.id", "ASC")
        .offset((pagina - 1) * limite)
        .limit(limite)
        .getRawMany<Record<string, unknown>>();
      return { datos, total };
    });
  }

  async crear(
    manager: EntityManager,
    entrada: {
      expedienteId: string;
      areaId: string;
      ninoId: string | null;
      tipoAccionEvolutivaId: string;
      accion: string;
      contenido: string;
      fechaAtencion: string;
      profesionalId: string;
      capturadoPor: string;
      planSeguimiento: string | null;
      resultado: string | null;
    },
  ) {
    const creada = await manager.getRepository(EntradaEvolutivaEntity).save({
      ...entrada,
      fechaAtencion: new Date(entrada.fechaAtencion),
    });
    return this.obtenerPresentada(creada.id, manager);
  }

  entrada(id: string, manager = this.data.manager, bloquear = false) {
    return manager.getRepository(EntradaEvolutivaEntity).findOne({
      where: { id },
      ...(bloquear ? { lock: { mode: "pessimistic_write" as const } } : {}),
    });
  }

  async actualizar(manager: EntityManager, entrada: EntradaEvolutivaEntity) {
    await manager.getRepository(EntradaEvolutivaEntity).save(entrada);
    return this.obtenerPresentada(entrada.id, manager);
  }

  obtenerPresentada(id: string, manager = this.data.manager) {
    return this.consultaPresentacion(manager)
      .where("entrada.id = :id", { id })
      .getRawOne<Record<string, unknown>>();
  }

  tiposAccion() {
    return this.data.getRepository(TipoAccionEvolutivaEntity).find({
      where: { activo: true },
      order: { orden: "ASC", id: "ASC" },
      select: { codigo: true, nombre: true },
    });
  }

  /** La auditoría JSONB requiere una proyección PostgreSQL específica. */
  revisiones(id: string, q: ListaDto) {
    return this.data.transaction("REPEATABLE READ", async (manager) => {
      const [cantidad] = await manager.query<Array<{ total: string }>>(
        `SELECT count(*)::text AS total
         FROM new_horizons.revision_registro
         WHERE tabla='entrada_evolutiva' AND registro_id=$1::text`,
        [id],
      );
      const filas = await manager.query<Array<Record<string, unknown>>>(
        `SELECT r.id,r.operacion,
                CASE WHEN r.anterior IS NULL THEN NULL
                     ELSE r.anterior || jsonb_build_object('profesional_id',r.anterior->>'profesional_id') END AS anterior,
                r.nuevo || jsonb_build_object('profesional_id',r.nuevo->>'profesional_id') AS nuevo,
                r.actor_id,r.motivo,r.registrado_en,u.nombre_usuario,
                e.nombre AS autor_nombre
         FROM new_horizons.revision_registro r
         JOIN new_horizons.usuario u ON u.id_usuario=r.actor_id
         LEFT JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado
         WHERE r.tabla='entrada_evolutiva' AND r.registro_id=$1::text
         ORDER BY r.id LIMIT $2 OFFSET $3`,
        [id, q.limite, (q.pagina - 1) * q.limite],
      );
      return { filas, total: Number(cantidad.total) };
    });
  }

  private consultaPresentacion(manager: EntityManager) {
    return manager
      .getRepository(EntradaEvolutivaEntity)
      .createQueryBuilder("entrada")
      .innerJoin(
        ProfesionalFormularioEntity,
        "profesional",
        "profesional.id = entrada.profesionalId",
      )
      .innerJoin(
        TipoAccionEvolutivaEntity,
        "tipoAccion",
        "tipoAccion.id = entrada.tipoAccionEvolutivaId",
      )
      .select("entrada.id", "id")
      .addSelect("entrada.expedienteId", "expedienteId")
      .addSelect("entrada.areaId", "areaId")
      .addSelect("entrada.ninoId", "ninoId")
      .addSelect("tipoAccion.codigo", "tipoAccionCodigo")
      .addSelect("tipoAccion.nombre", "tipoAccionNombre")
      .addSelect("entrada.accion", "accion")
      .addSelect("entrada.contenido", "contenido")
      .addSelect("entrada.planSeguimiento", "planSeguimiento")
      .addSelect("entrada.resultado", "resultado")
      .addSelect("entrada.fechaAtencion", "fechaAtencion")
      .addSelect("entrada.profesionalId", "profesionalId")
      .addSelect("profesional.nombre", "profesionalNombre")
      .addSelect("entrada.capturadoPor", "capturadoPor")
      .addSelect("entrada.version", "version")
      .addSelect("entrada.registradoEn", "registradoEn")
      .addSelect("entrada.actualizadoEn", "actualizadoEn");
  }
}
