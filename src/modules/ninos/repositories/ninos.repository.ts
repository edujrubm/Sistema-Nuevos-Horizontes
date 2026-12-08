import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import {
  DataSource,
  EntityManager,
  QueryFailedError,
  Repository,
} from "typeorm";

import { ActualizarNinoDto } from "../dto/actualizar-nino.dto";
import { CambiarEstadoNinoDto } from "../dto/cambiar-estado-nino.dto";
import { CrearNinoDto } from "../dto/crear-nino.dto";
import { CASO_REFERIDO_Y_ASIGNADO_SQL, ROLES_VIGENTES_CASO_SQL } from "../../../common/database/autorizacion-caso-referido";
import { ExpedienteEntity } from "../../beneficiarias/entities/expediente.entity";
import { NinoEntity } from "../entities/nino.entity";

@Injectable()
export class NinosRepository {
  constructor(
    @InjectRepository(NinoEntity)
    private readonly repository: Repository<NinoEntity>,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  private async prepararAuditoria(manager: EntityManager, motivo: string) {
    const nombre = this.config.get<string>(
      "AUDIT_ACTOR_USERNAME",
      "actor_pruebas_persona1",
    );
    const usuarios = await manager.query<Array<{ id: string }>>(
      `SELECT id_usuario::text AS id FROM new_horizons.usuario WHERE nombre_usuario = $1`,
      [nombre],
    );
    if (!usuarios[0])
      throw new Error("No existe el actor técnico de auditoría configurado.");
    await manager.query(
      "SELECT set_config('new_horizons.actor_id', $1, true)",
      [usuarios[0].id],
    );
    await manager.query("SELECT set_config('new_horizons.motivo', $1, true)", [
      motivo,
    ]);
  }

  /** Une capacidad, derivación y asignación en el mismo ámbito del expediente real. */
  private consultaInfantilAutorizada(actorId: string) {
    return this.repository.createQueryBuilder("nino")
      .innerJoin(ExpedienteEntity, "expediente", "expediente.id_expediente=nino.expediente_id AND expediente.activo")
      .where("nino.activo")
      .andWhere(`EXISTS (
        WITH roles AS (${ROLES_VIGENTES_CASO_SQL})
        SELECT 1 FROM roles
        JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=roles.rol_id
        JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
        JOIN new_horizons.recursos rec ON rec.id_recursos=rp.id_recursos
        WHERE p.tipo_permisos='consultar' AND rec.tipo_recursos='datos_infantiles'
          AND ${CASO_REFERIDO_Y_ASIGNADO_SQL}
      )`, { actorId });
  }

  listarPorBeneficiaria(beneficiariaId: string, actorId: string) {
    return this.consultaInfantilAutorizada(actorId)
      .andWhere("expediente.beneficiaria_id=:beneficiariaId", { beneficiariaId })
      .orderBy("nino.nino_id", "ASC")
      .getMany();
  }

  buscarPorId(id: string, actorId: string) {
    return this.consultaInfantilAutorizada(actorId)
      .andWhere("nino.nino_id=:id", { id })
      .getOne();
  }
  async crear(beneficiariaId: string, entrada: CrearNinoDto) {
    return this.dataSource
      .transaction(async (manager) => {
        await this.prepararAuditoria(
          manager,
          "Registro de hija o hijo desde el expediente",
        );
        const existeBeneficiaria = await manager.query<Array<{ id: string }>>(
          `SELECT id_beneficiaria::text AS id FROM new_horizons.beneficiaria
           WHERE id_beneficiaria=$1::bigint`,
          [beneficiariaId],
        );
        if (!existeBeneficiaria[0])
          return { estado: "BENEFICIARIA_NO_ENCONTRADA" as const };
        const [expediente] = await manager.query<Array<{ id: string }>>(
          `SELECT id_expediente::text AS id FROM new_horizons.expediente
           WHERE beneficiaria_id=$1::bigint AND activo=true
           ORDER BY id_expediente DESC LIMIT 1`,
          [beneficiariaId],
        );
        if (!expediente) return { estado: "EXPEDIENTE_NO_ENCONTRADO" as const };
        const repository = manager.getRepository(NinoEntity);
        const cui = entrada.cui?.trim() ?? null;
        if (cui && (await repository.findOne({ where: { cui } })))
          return { estado: "CUI_DUPLICADO" as const };
        const nino = await repository.save(
          repository.create({
            expedienteId: expediente.id,
            nombre: entrada.nombre.trim(),
            cui,
            fechaNacimiento: entrada.fechaNacimiento ?? null,
            reconocido: entrada.reconocido ?? null,
            genero: entrada.genero ?? null,
          }),
        );
        return { estado: "CREADO" as const, nino };
      })
      .catch((error: unknown) => {
        if (
          error instanceof QueryFailedError &&
          (error.driverError as { code?: string }).code === "23505"
        )
          return { estado: "CUI_DUPLICADO" as const };
        throw error;
      });
  }

  async actualizar(id: string, entrada: ActualizarNinoDto) {
    return this.dataSource
      .transaction(async (manager) => {
        await this.prepararAuditoria(manager, entrada.motivo);
        const repository = manager.getRepository(NinoEntity);
        const nino = await repository.findOne({
          where: { id },
          lock: { mode: "pessimistic_write" },
        });
        if (!nino) return { estado: "NO_ENCONTRADO" as const };
        if (nino.version !== entrada.version)
          return { estado: "CONFLICTO_VERSION" as const };
        if (entrada.cui && entrada.cui !== nino.cui) {
          const duplicado = await repository.findOne({
            where: { cui: entrada.cui },
          });
          if (duplicado) return { estado: "CUI_DUPLICADO" as const };
        }
        Object.assign(nino, {
          ...(entrada.nombre !== undefined && {
            nombre: entrada.nombre.trim(),
          }),
          ...(entrada.cui !== undefined && { cui: entrada.cui.trim() }),
          ...(entrada.fechaNacimiento !== undefined && {
            fechaNacimiento: entrada.fechaNacimiento,
          }),
          ...(entrada.reconocido !== undefined && {
            reconocido: entrada.reconocido,
          }),
          ...(entrada.genero !== undefined && { genero: entrada.genero }),
        });
        await repository.save(nino);
        return {
          estado: "ACTUALIZADO" as const,
          nino: await repository.findOneByOrFail({ id }),
        };
      })
      .catch((error: unknown) => {
        if (
          error instanceof QueryFailedError &&
          (error.driverError as { code?: string }).code === "23505"
        ) {
          return { estado: "CUI_DUPLICADO" as const };
        }
        throw error;
      });
  }

  async cambiarEstado(
    id: string,
    activo: boolean,
    entrada: CambiarEstadoNinoDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await this.prepararAuditoria(manager, entrada.motivo);
      const repository = manager.getRepository(NinoEntity);
      const nino = await repository.findOne({
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!nino) return { estado: "NO_ENCONTRADO" as const };
      if (nino.version !== entrada.version)
        return { estado: "CONFLICTO_VERSION" as const };
      if (nino.activo === activo) return { estado: "SIN_CAMBIO" as const };
      nino.activo = activo;
      nino.inactivadoEn = activo ? null : new Date();
      nino.motivoInactivacion = activo ? null : entrada.motivo;
      await repository.save(nino);
      return {
        estado: "ACTUALIZADO" as const,
        nino: await repository.findOneByOrFail({ id }),
      };
    });
  }
}
