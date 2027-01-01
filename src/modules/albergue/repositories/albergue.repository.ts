import { ROLES_VIGENTES_CASO_SQL } from "../../../common/database/autorizacion-caso-referido";
import { establecerActorAutenticado } from "../../../common/database/actor-autenticado";
import { EstanciaNino } from "../entities/estancia-nino.entity";
import { MovimientoNino } from "../entities/movimiento-nino.entity";
import { EventoAlbergue } from "../entities/evento-albergue.entity";
import { BeneficiariaEntity, ExpedienteEntity } from "../../beneficiarias";
import { NinoEntity } from "../../ninos";
import { ErrorApi } from "../../../common/errors/error-api";
import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
  InternalServerErrorException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DataSource, QueryFailedError, IsNull, EntityManager } from "typeorm";

import { ActivoAlbergue } from "../entities/activo-albergue.entity";
import { CrearEstanciaDto } from "../dto/crear-estancia.dto";
import { MovimientoAlbergue } from "../entities/movimiento-albergue.entity";
import { CrearSalidaTemporalDto } from "../dto/crear-salida-temporal.dto";
import { CrearNacimientoDto } from "../dto/crear-nacimiento.dto";

/** Escrituras atómicas: conserva bloqueos, reloj de BD y auditoría en el mismo manager. */
@Injectable()
export class AlbergueRepository {
  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  private async actor(
    m: EntityManager,
    motivo = "Operación auditada de Albergue",
  ) {
    if (
      !["development", "test"].includes(
        this.config.get<string>("NODE_ENV") || process.env.NODE_ENV || "",
      )
    )
      throw new ErrorApi("CONFIGURACION_INCOMPLETA");
    const [u] = await m.query(
      "SELECT id_usuario::text AS id FROM new_horizons.usuario WHERE nombre_usuario=$1",
      [
        this.config.get<string>(
          "AUDIT_ACTOR_USERNAME",
          "actor_pruebas_persona1",
        ),
      ],
    );
    if (!u)
      throw new InternalServerErrorException(
        "Actor de auditoría no configurado",
      );
    await m.query(
      "SELECT set_config('new_horizons.actor_id',$1,true),set_config('new_horizons.motivo',$2,true)",
      [u.id, motivo],
    );
    return u.id as string;
  }

  private async evento(
    m: EntityManager,
    id: string,
    tipo: string,
    motivo: string,
    datos?: { movimientoId?: string; ninoId?: string; actorId?: string },
  ) {
    const actor = datos?.actorId ?? await this.actor(m, motivo);
    await m
      .getRepository(EventoAlbergue)
      .insert({
        estanciaId: id,
        tipo,
        registradoPor: actor,
        motivo,
        movimientoId: datos?.movimientoId ?? null,
        ninoId: datos?.ninoId ?? null,
      });
  }

  async crearEstancia(dto: CrearEstanciaDto): Promise<ActivoAlbergue> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        // 1. Verificar que la beneficiaria exista
        const beneficiaria = await manager
          .getRepository(BeneficiariaEntity)
          .findOne({
            select: { id: true },
            where: { id: dto.beneficiariaId },
            lock: { mode: "pessimistic_write" },
          });
        if (!beneficiaria) {
          throw new NotFoundException("La beneficiaria no existe");
        }

        const expediente = await manager
          .getRepository(ExpedienteEntity)
          .findOne({
            where: { beneficiariaId: dto.beneficiariaId, activo: true },
          });
        if (!expediente)
          throw new ConflictException(
            "La beneficiaria requiere un expediente activo",
          );
        const [inicial] = await manager.query<{ id: string }[]>(
          `SELECT id_ficha_atencion::text AS id
           FROM new_horizons.ficha_atencion
           WHERE expediente_id=$1 AND tipo='INICIAL' AND estado='CONFIRMADA'
           FOR SHARE`,
          [expediente.id],
        );
        if (!inicial)
          throw new ConflictException("El ingreso requiere una ficha inicial confirmada");

        // 2. Verificar que no tenga una estancia activa
        const estanciaActiva = await manager.findOne(ActivoAlbergue, {
          where: {
            beneficiariaId: dto.beneficiariaId,
            fechaEgreso: IsNull(),
          },
        });

        if (estanciaActiva) {
          throw new ErrorApi("ESTANCIA_ACTIVA_EXISTENTE");
        }

        // El ingreso se abre por fecha; el esquema deriva el estado de las fechas y movimientos.
        const fechaActual = await manager.query(
          `
        SELECT
          (CURRENT_TIMESTAMP AT TIME ZONE 'America/Guatemala')::date::text
          AS fecha
        `,
        );

        // 5. Crear la estancia
        const estancia = manager.create(ActivoAlbergue, {
          beneficiariaId: dto.beneficiariaId,
          fechaIngreso: fechaActual[0].fecha,
          fechaEgreso: null,
        });

        // 6. Guardar y devolver el registro
        const actor = await this.actor(manager);
        const guardada = await manager.save(estancia);
        for (const ninoId of dto.ninoIds || []) {
          const [n] = await manager.query(
            `SELECT n.nino_id FROM new_horizons.nino n JOIN new_horizons.expediente e ON e.id_expediente=n.expediente_id WHERE n.nino_id=$1 AND e.beneficiaria_id=$2 AND n.activo=true FOR UPDATE OF n`,
            [ninoId, dto.beneficiariaId],
          );
          if (!n)
            throw new BadRequestException(
              "El niño no pertenece al expediente o está inactivo",
            );
          await manager
            .getRepository(EstanciaNino)
            .insert({
              activoAlbergueId: guardada.id,
              ninoId,
              fechaIngreso: () => "clock_timestamp()",
              registradoPor: actor,
            });
        }
        await this.evento(
          manager,
          guardada.id,
          "INGRESO",
          "Ingreso de beneficiaria y acompañantes seleccionados",
        );
        return guardada;
      });
    } catch (error: unknown) {
      // 7. Traducir conflictos de unicidad de PostgreSQL
      if (error instanceof QueryFailedError) {
        const dbError = error.driverError as {
          code?: string;
          constraint?: string;
        };

        if (
          dbError.code === "23505" &&
          dbError.constraint === "uq_estancia_beneficiaria_activa"
        ) {
          throw new ErrorApi("ESTANCIA_ACTIVA_EXISTENTE");
        }
      }

      throw error;
    }
  }

  /** Obtiene el nombre de presentación sin convertir texto libre en una cuenta interna. */
  private async nombrePersonaAsignada(
    manager: EntityManager,
    usuarioId: string | null,
    personaExterna: string | null,
    exigirCuentaActiva = true,
  ): Promise<string | null> {
    if (personaExterna !== null) return personaExterna;
    const [asignada] = await manager.query<{ nombre: string }[]>(
      `SELECT e.nombre
       FROM new_horizons.usuario u JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado
       WHERE u.id_usuario=$1 AND (NOT $2::boolean OR u.activo)`,
      [usuarioId, exigirCuentaActiva],
    );
    return asignada?.nombre ?? null;
  }

  async registrarSalidaTemporal(
    estanciaId: string,
    dto: CrearSalidaTemporalDto,
    actorId: string,
  ) {
    if (!/^[1-9]\d*$/.test(estanciaId)) {
      throw new BadRequestException("El ID de la estancia no es válido");
    }

    const personaExternaNombre = dto.personaExternaNombre?.trim() || null;
    const usuarioAsignadoId = dto.usuarioAsignadoId || null;
    if (Boolean(personaExternaNombre) === Boolean(usuarioAsignadoId))
      throw new BadRequestException("Identifica a una persona interna o externa para la salida");

    return this.dataSource.transaction(async (manager) => {
      // 1. Bloquear la estancia para evitar operaciones simultáneas
      const estancia = await manager
        .getRepository(ActivoAlbergue)
        .createQueryBuilder("estancia")
        .setLock("pessimistic_write")
        .where("estancia.id = :id", { id: estanciaId })
        .getOne();

      if (!estancia) {
        throw new NotFoundException("La estancia no existe");
      }

      // 2. Comprobar que la estancia siga abierta
      if (estancia.fechaEgreso !== null) {
        throw new ErrorApi("ESTANCIA_FINALIZADA");
      }

      // 3. Verificar si existe una salida temporal pendiente
      const salidaPendiente = await manager.findOne(MovimientoAlbergue, {
        where: {
          activoAlbergueId: estanciaId,
          entrada: IsNull(),
        },
      });

      if (salidaPendiente) {
        throw new ErrorApi("SALIDA_TEMPORAL_EXISTENTE");
      }

      const trabajadorAsignado = await this.nombrePersonaAsignada(
        manager,
        usuarioAsignadoId,
        personaExternaNombre,
      );
      if (!trabajadorAsignado)
        throw new BadRequestException("La cuenta asignada no existe o no está activa");
      await establecerActorAutenticado(manager, actorId, dto.destino);

      // 4. Registrar la salida con fecha y hora del servidor
      const insercion = await manager
        .getRepository(MovimientoAlbergue)
        .createQueryBuilder()
        .insert()
        .values({
          activoAlbergueId: estanciaId,
          salida: () => "CURRENT_TIMESTAMP",
          entrada: null,
          destino: dto.destino,
          usuarioAsignadoId,
          personaExternaNombre,
        })
        .returning("*")
        .execute();
      const row = insercion.raw[0];
      const resultado = [
        {
          id: row.movimiento_albergue_id,
          activoAlbergueId: row.activo_albergue_id,
          salida: row.salida,
          entrada: row.entrada,
          destino: row.destino,
          trabajadorAsignado,
        },
      ];

      for (const ninoId of dto.ninoIds ?? []) {
        const estanciaNino = await manager
          .getRepository(EstanciaNino)
          .findOne({
            where: {
              activoAlbergueId: estanciaId,
              ninoId,
              fechaEgreso: IsNull(),
            },
            lock: { mode: "pessimistic_write" },
          });
        if (!estanciaNino)
          throw new BadRequestException(
            "La hija o hijo no pertenece a esta estancia activa",
          );
        await manager
          .getRepository(MovimientoNino)
          .insert({
            estanciaNinoId: estanciaNino.id,
            tipo: "SALIDA_TEMPORAL",
            destino: dto.destino,
            responsable: trabajadorAsignado,
            registradoPor: actorId,
          });
      }

      await this.evento(
        manager,
        estanciaId,
        "SALIDA_TEMPORAL",
        dto.destino,
        { movimientoId: resultado[0].id, actorId },
      );
      return resultado[0];
    });
  }

  async registrarRetorno(estanciaId: string, actorId: string) {
    if (!/^[1-9]\d*$/.test(estanciaId)) {
      throw new BadRequestException("El ID de la estancia no es válido");
    }

    return this.dataSource.transaction(async (manager) => {
      // 1. Bloquear la estancia para evitar operaciones simultáneas
      const estancia = await manager
        .getRepository(ActivoAlbergue)
        .createQueryBuilder("estancia")
        .setLock("pessimistic_write")
        .where("estancia.id = :id", { id: estanciaId })
        .getOne();

      if (!estancia) {
        throw new NotFoundException("La estancia no existe");
      }

      // 2. Verificar que la estancia esté abierta
      if (estancia.fechaEgreso !== null) {
        throw new ErrorApi("ESTANCIA_FINALIZADA");
      }

      // 3. Buscar la salida temporal pendiente
      const salidaPendiente = await manager.findOne(MovimientoAlbergue, {
        where: {
          activoAlbergueId: estanciaId,
          entrada: IsNull(),
        },
        order: {
          salida: "DESC",
        },
      });

      if (!salidaPendiente) {
        throw new ErrorApi("SALIDA_TEMPORAL_NO_EXISTENTE");
      }

      const trabajadorAsignado = await this.nombrePersonaAsignada(
        manager,
        salidaPendiente.usuarioAsignadoId,
        salidaPendiente.personaExternaNombre,
        false,
      );
      const motivo = "Retorno de beneficiaria";
      await establecerActorAutenticado(manager, actorId, motivo);
      // 4. Registrar el retorno con la fecha y hora de PostgreSQL
      const actualizacion = await manager
        .getRepository(MovimientoAlbergue)
        .createQueryBuilder()
        .update()
        .set({ entrada: () => "CURRENT_TIMESTAMP" })
        .where({ id: salidaPendiente.id, entrada: IsNull() })
        .returning("*")
        .execute();
      const resultado = actualizacion.raw.map(
        (row: Record<string, unknown>) => ({
          id: row.movimiento_albergue_id,
          activoAlbergueId: row.activo_albergue_id,
          salida: row.salida,
          entrada: row.entrada,
          destino: row.destino,
          trabajadorAsignado,
        }),
      );

      const filas = Array.isArray(resultado[0]) ? resultado[0] : resultado;
      if (filas.length === 0) {
        throw new ConflictException("El retorno ya fue registrado");
      }

      await manager.query(
        `INSERT INTO new_horizons.movimiento_nino(estancia_nino_id,tipo,registrado_por)
         SELECT en.id,'RETORNO',$2
         FROM new_horizons.estancia_nino en
         WHERE en.activo_albergue_id=$1 AND en.fecha_egreso IS NULL
           AND (SELECT mn.tipo FROM new_horizons.movimiento_nino mn WHERE mn.estancia_nino_id=en.id ORDER BY mn.fecha DESC,mn.id DESC LIMIT 1)='SALIDA_TEMPORAL'`,
        [estanciaId, actorId],
      );

      await this.evento(
        manager,
        estanciaId,
        "RETORNO",
        motivo,
        { movimientoId: filas[0].id, actorId },
      );
      return filas[0];
    });
  }

  /** Valida la capacidad de egreso y la asignación del expediente antes de cerrar la estancia. */
  async registrarEgreso(estanciaId: string, motivo: string, actorId: string) {
    return this.dataSource.transaction(async (manager) => {
      const [estancia] = await manager.query<Array<{ id: string; fechaEgreso: string | null }>>(
        `WITH roles AS (${ROLES_VIGENTES_CASO_SQL.replaceAll(":actorId", "$2::bigint")})
         SELECT s.activo_albergue_id::text AS id,s.fecha_egreso AS "fechaEgreso"
         FROM new_horizons.activos_albergue s
         JOIN new_horizons.expediente e ON e.beneficiaria_id=s.beneficiaria_id AND e.activo
         WHERE s.activo_albergue_id=$1::bigint AND EXISTS (
           SELECT 1 FROM roles
           JOIN new_horizons.area a ON a.id_area=roles.id_area AND a.nombre_area='Albergue Temporal'
           JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=roles.rol_id
           JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
           JOIN new_horizons.recursos r ON r.id_recursos=rp.id_recursos
           JOIN new_horizons.asignacion_expediente ae ON ae.expediente_id=e.id_expediente
             AND ae.area_id=roles.id_area AND ae.empleado_id=roles.id_empleado
           WHERE p.tipo_permisos='confirmar_egreso' AND r.tipo_recursos='estancias_albergue'
             AND ae.fecha_inicio<=CURRENT_TIMESTAMP
             AND (ae.fecha_fin IS NULL OR ae.fecha_fin>CURRENT_TIMESTAMP)
         ) FOR UPDATE OF s,e`,
        [estanciaId, actorId],
      );
      if (!estancia) throw new ForbiddenException("No se autorizó el egreso de esta estancia.");
      if (estancia.fechaEgreso !== null) throw new ErrorApi("ESTANCIA_FINALIZADA");
      const [movimiento] = await manager.query<Array<{ pendiente: boolean }>>(
        `SELECT EXISTS (
           SELECT 1 FROM new_horizons.movimiento_albergue
           WHERE activo_albergue_id=$1::bigint AND entrada IS NULL
         ) AS pendiente`,
        [estanciaId],
      );
      if (movimiento.pendiente) throw new ErrorApi("SALIDA_TEMPORAL_EXISTENTE");

      await establecerActorAutenticado(manager, actorId, motivo);
      const [cerrada] = await manager.query<Array<{
        id: string; beneficiariaId: string; fechaIngreso: string; fechaEgreso: string;
      }>>(
        `WITH egreso AS (
           UPDATE new_horizons.activos_albergue
           SET fecha_egreso=(CURRENT_TIMESTAMP AT TIME ZONE 'America/Guatemala')::date
           WHERE activo_albergue_id=$1::bigint
           RETURNING activo_albergue_id,beneficiaria_id,fecha_ingreso,fecha_egreso
         )
         SELECT activo_albergue_id::text AS id,beneficiaria_id::text AS "beneficiariaId",
                fecha_ingreso::text AS "fechaIngreso",fecha_egreso::text AS "fechaEgreso"
         FROM egreso`,
        [estanciaId],
      );
      await manager.query(
        "UPDATE new_horizons.estancia_nino SET fecha_egreso=clock_timestamp() WHERE activo_albergue_id=$1::bigint AND fecha_egreso IS NULL",
        [estanciaId],
      );
      await manager.getRepository(EventoAlbergue).insert({
        estanciaId, tipo: "EGRESO", registradoPor: actorId, motivo,
      });
      return cerrada;
    });
  }
  async registrarNacimiento(estanciaId: string, dto: CrearNacimientoDto) {
    if (!/^[1-9]\d*$/.test(estanciaId)) {
      throw new BadRequestException("El ID de la estancia no es válido");
    }

    return this.dataSource.transaction(async (manager) => {
      // 1. Bloquear y verificar la estancia
      const estancia = await manager
        .getRepository(ActivoAlbergue)
        .createQueryBuilder("estancia")
        .setLock("pessimistic_write")
        .where("estancia.id = :id", { id: estanciaId })
        .getOne();

      if (!estancia) {
        throw new NotFoundException("La estancia no existe");
      }

      if (estancia.fechaEgreso !== null) {
        throw new ErrorApi("ESTANCIA_FINALIZADA");
      }

      // 2. Obtener el expediente de la beneficiaria
      const expedientes = await manager.getRepository(ExpedienteEntity).find({
        where: { beneficiariaId: estancia.beneficiariaId },
        select: { id: true },
      });

      if (expedientes.length === 0) {
        throw new ConflictException(
          "La beneficiaria no tiene un expediente registrado",
        );
      }

      const expedienteId = expedientes[0].id as string;

      // 3. Validar que la fecha sea válida y no sea futura
      const fecha = await manager.query(
        `
      SELECT
        $1::date <=
        (CURRENT_TIMESTAMP AT TIME ZONE 'America/Guatemala')::date
        AS valida
      `,
        [dto.fechaNacimiento],
      );

      if (!fecha[0].valida) {
        throw new BadRequestException(
          "La fecha de nacimiento no puede ser futura",
        );
      }

      // 4. Buscar posibles registros duplicados
      const coincidencias = await manager.query(
        `
      SELECT nino_id::text AS id
      FROM new_horizons.nino
      WHERE expediente_id = $1
        AND LOWER(nombre) = LOWER($2)
        AND fecha_nac = $3::date
      `,
        [expedienteId, dto.nombre.trim(), dto.fechaNacimiento],
      );

      if (coincidencias.length > 0) {
        throw new ConflictException(
          "Ya existe un niño con ese nombre y fecha de nacimiento en el expediente",
        );
      }

      // La identidad técnica y el motivo se fijan antes del alta en la misma conexión.
      const actor = await this.actor(
        manager,
        "Registro de nacimiento en albergue",
      );

      // 5. Registrar al recién nacido
      const nuevo = await manager.getRepository(NinoEntity).save({
        expedienteId,
        nombre: dto.nombre.trim(),
        fechaNacimiento: dto.fechaNacimiento,
        cui: dto.cui ?? null,
        genero: dto.genero ?? null,
        reconocido: dto.reconocido ?? null,
      });
      const resultado = [
        {
          id: nuevo.id,
          expedienteId: nuevo.expedienteId,
          nombre: nuevo.nombre,
          fechaNacimiento: nuevo.fechaNacimiento,
          cui: nuevo.cui,
          genero: nuevo.genero,
          reconocido: nuevo.reconocido,
        },
      ];

      await manager
        .getRepository(EstanciaNino)
        .insert({
          activoAlbergueId: estanciaId,
          ninoId: resultado[0].id,
          fechaIngreso: () => "clock_timestamp()",
          registradoPor: actor,
        });
      await this.evento(
        manager,
        estanciaId,
        "NACIMIENTO",
        "Nacimiento y vinculación a estancia",
        { ninoId: resultado[0].id },
      );
      return resultado[0];
    });
  }
}
