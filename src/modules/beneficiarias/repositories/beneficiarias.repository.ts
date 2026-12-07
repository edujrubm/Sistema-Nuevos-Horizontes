import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import {
  DataSource,
  EntityManager,
  QueryFailedError,
  Repository,
} from "typeorm";

import { ActualizarBeneficiariaDto } from "../dto/actualizar-beneficiaria.dto";
import { BuscarCoincidenciasDto } from "../dto/buscar-coincidencias.dto";
import { CambiarEstadoDto } from "../dto/cambiar-estado.dto";
import { CrearBeneficiariaDto } from "../dto/crear-beneficiaria.dto";
import { CrearLugarOcupacionDto } from "../dto/crear-lugar-ocupacion.dto";
import { CrearResidenciaDto } from "../dto/crear-residencia.dto";
import { ListarBeneficiariasDto } from "../dto/listar-beneficiarias.dto";
import { BeneficiariaEntity } from "../entities/beneficiaria.entity";
import { ExpedienteEntity } from "../entities/expediente.entity";
import { FichaInicialEntity } from "../../ficha-inicial/entities/ficha-inicial.entity";
import { DocumentoIdentificacionBeneficiariaEntity } from "../entities/documento-identificacion-beneficiaria.entity";

export interface ContextoCreacionFicha {
  usuarioId: string;
  migracion?: {
    sistema: string;
    referencia: string;
  };
}

@Injectable()
export class BeneficiariasRepository {
  constructor(
    @InjectRepository(BeneficiariaEntity)
    private readonly repository: Repository<BeneficiariaEntity>,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  private async prepararAuditoria(
    manager: EntityManager,
    motivo: string,
    actorId?: string,
  ) {
    const filas = actorId
      ? [{ id: actorId }]
      : await manager.query<Array<{ id: string }>>(
          `SELECT id_usuario::text AS id FROM new_horizons.usuario
           WHERE nombre_usuario = $1`,
          [
            this.config.get<string>(
              "AUDIT_ACTOR_USERNAME",
              "actor_pruebas_persona1",
            ),
          ],
        );
    if (!filas[0])
      throw new Error("No existe el actor técnico de auditoría configurado.");
    await manager.query(
      "SELECT set_config('new_horizons.actor_id', $1, true)",
      [filas[0].id],
    );
    await manager.query("SELECT set_config('new_horizons.motivo', $1, true)", [
      motivo,
    ]);
  }

  async listar(filtros: ListarBeneficiariasDto): Promise<BeneficiariaEntity[]> {
    const consulta = this.repository
      .createQueryBuilder("beneficiaria")
      .orderBy("beneficiaria.id_beneficiaria", "ASC")
      .take(filtros.limite + 1);

    if (filtros.cursor) {
      consulta.andWhere("beneficiaria.id_beneficiaria > :cursor", {
        cursor: filtros.cursor,
      });
    }
    if (filtros.nombre?.trim()) {
      consulta.andWhere("beneficiaria.nombre ILIKE :nombre", {
        nombre: `%${filtros.nombre.trim()}%`,
      });
    }
    return this.cargarDocumentosPrioritarios(await consulta.getMany());
  }

  private async cargarDocumentosPrioritarios(
    beneficiarias: BeneficiariaEntity[],
  ): Promise<BeneficiariaEntity[]> {
    if (!beneficiarias.length) return beneficiarias;
    const documentos = await this.dataSource.query<
      Array<{
        beneficiariaId: string;
        numero: string;
        tipoDocumento: "DPI_CUI" | "PASAPORTE" | "OTRO";
      }>
    >(
      `SELECT DISTINCT ON (beneficiaria_id)
              beneficiaria_id::text AS "beneficiariaId", numero,
              tipo_documento AS "tipoDocumento"
       FROM new_horizons.v_documentos_beneficiaria_priorizados
       WHERE beneficiaria_id=ANY($1::bigint[])
       ORDER BY beneficiaria_id,prioridad,id`,
      [beneficiarias.map((beneficiaria) => beneficiaria.id)],
    );
    const porBeneficiaria = new Map(
      documentos.map((documento) => [documento.beneficiariaId, documento]),
    );
    return beneficiarias.map((beneficiaria) => {
      const documento = porBeneficiaria.get(beneficiaria.id);
      beneficiaria.documentoIdentificacion = documento?.numero ?? null;
      beneficiaria.tipoDocumento = documento?.tipoDocumento ?? null;
      return beneficiaria;
    });
  }

  async buscarPorId(id: string): Promise<BeneficiariaEntity | null> {
    const beneficiaria = await this.repository.findOne({ where: { id } });
    if (!beneficiaria) return null;
    return (await this.cargarDocumentosPrioritarios([beneficiaria]))[0];
  }

  async buscarDetallePorId(id: string) {
    const beneficiaria = await this.buscarPorId(id);
    if (!beneficiaria) return null;
    const [residencia] = beneficiaria.residenciaId
      ? await this.dataSource.query<Array<Record<string, unknown>>>(
          `SELECT r.id_residencia::text AS id,
                  r.direccion_actual AS "direccionActual", r.num_casa AS "numeroCasa",
                  r.num_celular AS "telefonoCelular",
                  r.direccion_alternativa AS "direccionAlternativa",
                  r.persona_enlace AS "personaEnlace",
                  r.relacion_persona_enlace AS "relacionPersonaEnlace",
                  r.urbano, geo.pais_id::text AS "paisResidenciaId",
                  geo.departamento_id::text AS "departamentoResidenciaId",
                  geo.municipio_id::text AS "municipioResidenciaId",
                  CASE WHEN ar.residencia_id IS NULL THEN NULL ELSE
                    jsonb_build_object(
                      'colonia', ar.colonia,
                      'barrioPopular', ar.barrio_popular, 'asentamiento', ar.asentamiento,
                      'zona', ar.zona, 'aldea', ar.aldea, 'caserio', ar.caserio,
                      'canton', ar.canton, 'otro', ar.otro
                    ) END AS "areaResidencial"
           FROM new_horizons.residencia r
           CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(r.pais_residencia_id,r.departamento_residencia_id,r.municipio_residencia_id) geo
           LEFT JOIN LATERAL (
             SELECT c.residencia_id,
               max(c.detalle) FILTER (WHERE c.categoria_codigo='COLONIA') AS colonia,
               max(c.detalle) FILTER (WHERE c.categoria_codigo='BARRIO_POPULAR') AS barrio_popular,
               max(c.detalle) FILTER (WHERE c.categoria_codigo='ASENTAMIENTO') AS asentamiento,
               max(c.detalle) FILTER (WHERE c.categoria_codigo='ZONA') AS zona,
               max(c.detalle) FILTER (WHERE c.categoria_codigo='ALDEA') AS aldea,
               max(c.detalle) FILTER (WHERE c.categoria_codigo='CASERIO') AS caserio,
               max(c.detalle) FILTER (WHERE c.categoria_codigo='CANTON') AS canton,
               max(c.detalle) FILTER (WHERE c.categoria_codigo='OTRO') AS otro
             FROM new_horizons.area_residencial_categoria c
             WHERE c.residencia_id=r.id_residencia AND c.activo
             GROUP BY c.residencia_id
           ) ar ON true
           WHERE r.id_residencia=$1::bigint`,
          [beneficiaria.residenciaId],
        )
      : [];
    const [lugarOcupacion] = beneficiaria.lugarOcupacionId
      ? await this.dataSource.query<Array<Record<string, unknown>>>(
          `SELECT lugar_ocupacion_id::text AS id, nombre, direccion, telefono,
                  persona_contacto AS "personaContacto",
                  cargo_persona_contacto AS "cargoPersonaContacto"
           FROM new_horizons.lugar_ocupacion
           WHERE lugar_ocupacion_id=$1::bigint`,
          [beneficiaria.lugarOcupacionId],
        )
      : [];
    const [origen] = await this.dataSource.query<
      Array<{
        paisOrigenId: string | null;
        departamentoOrigenId: string | null;
        municipioOrigenId: string | null;
      }>
    >(
      `SELECT geo.pais_id::text AS "paisOrigenId",geo.departamento_id::text AS "departamentoOrigenId",geo.municipio_id::text AS "municipioOrigenId"
       FROM new_horizons.beneficiaria b CROSS JOIN LATERAL
       new_horizons.resolver_jerarquia_geografica(b.pais_origen_id,b.departamento_origen_id,b.municipio_origen_id) geo
       WHERE b.id_beneficiaria=$1::bigint`,
      [id],
    );
    const [expediente] = await this.dataSource.query<
      Array<Record<string, unknown>>
    >(
      `SELECT id_expediente::text AS id, activo, version
       FROM new_horizons.expediente WHERE beneficiaria_id=$1::bigint`,
      [id],
    );
    const [fichaInicial] = await this.dataSource.query<
      Array<Record<string, unknown>>
    >(
      `SELECT f.id_ficha_atencion::text AS id, f.correlativo AS correlativo,
              f.lugar, f.fecha, f.estado, f.version,
              EXISTS (SELECT 1 FROM new_horizons.documento_identificacion_beneficiaria d
                WHERE d.beneficiaria_id=e.beneficiaria_id
                  AND d.tipo_documento <> 'DPI_CUI')
                AS "tieneDocumentoAlternativo"
       FROM new_horizons.ficha_atencion f
       JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
       WHERE e.beneficiaria_id=$1::bigint AND f.tipo='INICIAL'
       ORDER BY (f.estado='BORRADOR') DESC, f.id_ficha_atencion DESC LIMIT 1`,
      [id],
    );
    return {
      beneficiaria: { ...beneficiaria, ...origen },
      residencia,
      lugarOcupacion,
      expediente,
      fichaInicial,
    };
  }

  private async guardarAreaResidencial(
    manager: EntityManager,
    residenciaId: string,
    entrada: CrearResidenciaDto["areaResidencial"],
  ) {
    if (!entrada) return;
    const categorias = [
      ["COLONIA", entrada.colonia],
      ["BARRIO_POPULAR", entrada.barrioPopular],
      ["ASENTAMIENTO", entrada.asentamiento],
      ["ZONA", entrada.zona],
      ["ALDEA", entrada.aldea],
      ["CASERIO", entrada.caserio],
      ["CANTON", entrada.canton],
      ["OTRO", entrada.otro],
    ] as const;
    for (const [codigo, detalle] of categorias) {
      if (detalle == null) {
        await manager.query(
          `UPDATE new_horizons.area_residencial_categoria SET activo=false
           WHERE residencia_id=$1::bigint AND categoria_codigo=$2 AND activo`,
          [residenciaId, codigo],
        );
      } else {
        await manager.query(
          `INSERT INTO new_horizons.area_residencial_categoria(residencia_id,categoria_codigo,detalle)
           VALUES ($1::bigint,$2,$3)
           ON CONFLICT(residencia_id,categoria_codigo) DO UPDATE SET detalle=EXCLUDED.detalle,activo=true
           WHERE area_residencial_categoria.detalle IS DISTINCT FROM EXCLUDED.detalle
              OR NOT area_residencial_categoria.activo`,
          [residenciaId, codigo, detalle],
        );
      }
    }
  }

  private async guardarResidencia(
    manager: EntityManager,
    entrada: CrearResidenciaDto | undefined,
    actualId?: string | null,
  ) {
    if (!entrada) return actualId ?? null;
    const valores = [
      entrada.direccionActual?.trim() ?? null,
      entrada.numeroCasa?.trim() ?? null,
      entrada.telefonoCelular?.trim() ?? null,
      entrada.direccionAlternativa?.trim() ?? null,
      entrada.personaEnlace?.trim() ?? null,
      entrada.relacionPersonaEnlace?.trim() ?? null,
      entrada.urbano ?? null,
      entrada.municipioResidenciaId || entrada.departamentoResidenciaId
        ? null
        : (entrada.paisResidenciaId ?? null),
      entrada.municipioResidenciaId
        ? null
        : (entrada.departamentoResidenciaId ?? null),
      entrada.municipioResidenciaId ?? null,
    ];
    if (actualId) {
      await manager.query(
        `UPDATE new_horizons.residencia SET direccion_actual=$2, num_casa=$3,
          num_celular=$4, direccion_alternativa=$5, persona_enlace=$6,
          relacion_persona_enlace=$7, urbano=$8, pais_residencia_id=$9::bigint,
          departamento_residencia_id=$10::bigint, municipio_residencia_id=$11::bigint
          WHERE id_residencia=$1::bigint`,
        [actualId, ...valores],
      );
      await this.guardarAreaResidencial(
        manager,
        actualId,
        entrada.areaResidencial,
      );
      return actualId;
    }
    const [fila] = await manager.query<Array<{ id: string }>>(
      `INSERT INTO new_horizons.residencia
        (direccion_actual,num_casa,num_celular,direccion_alternativa,persona_enlace,
         relacion_persona_enlace,urbano,pais_residencia_id,departamento_residencia_id,
         municipio_residencia_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::bigint,$9::bigint,$10::bigint)
       RETURNING id_residencia::text AS id`,
      valores,
    );
    await this.guardarAreaResidencial(
      manager,
      fila.id,
      entrada.areaResidencial,
    );
    return fila.id;
  }

  private async guardarLugarOcupacion(
    manager: EntityManager,
    entrada: CrearLugarOcupacionDto | undefined,
    actualId?: string | null,
  ) {
    if (!entrada) return actualId ?? null;
    const valores = [
      entrada.nombre?.trim() ?? null,
      entrada.direccion?.trim() ?? null,
      entrada.telefono?.trim() ?? null,
      entrada.personaContacto?.trim() ?? null,
      entrada.cargoPersonaContacto?.trim() ?? null,
    ];
    if (actualId) {
      await manager.query(
        `UPDATE new_horizons.lugar_ocupacion SET nombre=$2,direccion=$3,telefono=$4,
          persona_contacto=$5,cargo_persona_contacto=$6
         WHERE lugar_ocupacion_id=$1::bigint`,
        [actualId, ...valores],
      );
      return actualId;
    }
    const [fila] = await manager.query<Array<{ id: string }>>(
      `INSERT INTO new_horizons.lugar_ocupacion
        (nombre,direccion,telefono,persona_contacto,cargo_persona_contacto)
       VALUES ($1,$2,$3,$4,$5) RETURNING lugar_ocupacion_id::text AS id`,
      valores,
    );
    return fila.id;
  }

  /** Conserva un documento vigente fuera de la entidad maestra de la mujer. */
  private async guardarDocumentoIdentificacion(
    manager: EntityManager,
    beneficiariaId: string,
    entrada: Pick<
      CrearBeneficiariaDto,
      "tipoDocumento" | "numeroDocumento" | "otroTipoDocumento" | "paisEmisorId"
    >,
  ) {
    if (!entrada.tipoDocumento || !entrada.numeroDocumento) return;
    const documentos = manager.getRepository(
      DocumentoIdentificacionBeneficiariaEntity,
    );
    const numero =
      entrada.tipoDocumento === "DPI_CUI"
        ? entrada.numeroDocumento.replace(/\D/g, "")
        : entrada.numeroDocumento.trim();
    const existente = await documentos.findOne({
      where: { beneficiariaId, tipoDocumento: entrada.tipoDocumento },
      lock: { mode: "pessimistic_write" },
    });
    await documentos.save({
      ...(existente ?? {}),
      beneficiariaId,
      tipoDocumento: entrada.tipoDocumento,
      numero,
      otroTipoDocumento:
        entrada.tipoDocumento === "OTRO"
          ? (entrada.otroTipoDocumento?.trim() ?? null)
          : null,
      paisEmisorId: entrada.paisEmisorId ?? null,
    });
  }

  async crear(entrada: CrearBeneficiariaDto, contexto?: ContextoCreacionFicha) {
    return this.dataSource
      .transaction(async (manager) => {
        await this.prepararAuditoria(
          manager,
          "Registro inicial de beneficiaria",
          contexto?.usuarioId,
        );
        const repositorio = manager.getRepository(BeneficiariaEntity);
        if (entrada.numeroDocumento) {
          const numeroNormalizado =
            entrada.tipoDocumento === "DPI_CUI"
              ? entrada.numeroDocumento.replace(/\D/g, "")
              : entrada.numeroDocumento.trim();
          const [duplicada] = await manager.query<Array<{ id: string }>>(
            `SELECT beneficiaria_id::text AS id
             FROM new_horizons.documento_identificacion_beneficiaria
             WHERE tipo_documento=$1 AND numero=$2
             LIMIT 1`,
            [entrada.tipoDocumento, numeroNormalizado],
          );
          if (duplicada) return { conflictoCui: true as const };
        }
        const residenciaId = await this.guardarResidencia(
          manager,
          entrada.residencia,
        );
        const lugarOcupacionId = await this.guardarLugarOcupacion(
          manager,
          entrada.lugarOcupacion,
        );
        const beneficiaria = await repositorio.save(
          repositorio.create({
            nombre: entrada.nombre.trim(),
            fechaNacimiento: entrada.fechaNacimiento ?? null,
            alfabetismo: entrada.alfabetismo ?? null,
            paisOrigenId:
              entrada.municipioOrigenId || entrada.departamentoOrigenId
                ? null
                : (entrada.paisOrigenId ?? null),
            departamentoOrigenId: entrada.municipioOrigenId
              ? null
              : (entrada.departamentoOrigenId ?? null),
            municipioOrigenId: entrada.municipioOrigenId ?? null,
            ocupacionId: entrada.ocupacionId ?? null,
            enfermedadPermanente: entrada.enfermedadPermanente ?? null,
            nombreEnfermedad: entrada.nombreEnfermedad?.trim() ?? null,
            tipoTratamiento: entrada.tipoTratamiento?.trim() ?? null,
            otrosPadecimientos: entrada.otrosPadecimientos?.trim() ?? null,
            lugarOcupacionId,
            estadoCivilId: entrada.estadoCivilId ?? null,
            nivelEstudioId: entrada.nivelEstudioId ?? null,
            residenciaId,
            estudiaActualmente: entrada.estudiaActualmente ?? null,
          }),
        );
        await this.guardarDocumentoIdentificacion(
          manager,
          beneficiaria.id,
          entrada,
        );
        const expediente = await manager.getRepository(ExpedienteEntity).save({
          beneficiariaId: beneficiaria.id,
        });
        const fichaInicial = await manager
          .getRepository(FichaInicialEntity)
          .save({
            expedienteId: expediente.id,
            tipo: "INICIAL",
            lugar: entrada.fichaInicial.lugar?.trim() ?? null,
            fecha: entrada.fichaInicial.fechaEntrevista
              ? new Date(
                  `${entrada.fichaInicial.fechaEntrevista}T12:00:00.000Z`,
                )
              : new Date(),
            creadoPorUsuarioId: contexto?.usuarioId ?? null,
            origenRegistro: contexto?.migracion ? "MIGRADO" : "NUEVO",
            sistemaOrigen: contexto?.migracion?.sistema ?? null,
            referenciaOrigen: contexto?.migracion?.referencia ?? null,
            migradoPorUsuarioId: contexto?.migracion
              ? contexto.usuarioId
              : null,
            migradoEn: contexto?.migracion ? new Date() : null,
          });
        for (const [seccion, contenido] of Object.entries(
          entrada.fichaInicial.seccionesIniciales ?? {},
        )) {
          await manager.query(
            `INSERT INTO new_horizons.ficha_atencion_seccion
            (ficha_atencion_id,seccion,contenido) VALUES ($1::bigint,$2,$3::jsonb)`,
            [fichaInicial.id, seccion, JSON.stringify(contenido)],
          );
        }
        return {
          conflictoCui: false as const,
          beneficiaria,
          expediente,
          fichaInicial,
        };
      })
      .catch((error: unknown) => {
        if (error instanceof QueryFailedError) {
          const codigo = (error.driverError as { code?: string }).code;
          if (codigo === "23503" || codigo === "23514")
            return {
              conflictoCui: false as const,
              relacionIncompatible: true as const,
            };
        }
        throw error;
      });
  }

  async validarReferencias(entrada: CrearBeneficiariaDto): Promise<string[]> {
    const residencia = entrada.residencia;
    const parametros = [
      entrada.paisEmisorId ?? null,
      entrada.estadoCivilId ?? null,
      entrada.ocupacionId ?? null,
      entrada.nivelEstudioId ?? null,
      entrada.paisOrigenId ?? null,
      entrada.departamentoOrigenId ?? null,
      entrada.municipioOrigenId ?? null,
      residencia?.paisResidenciaId ?? null,
      residencia?.departamentoResidenciaId ?? null,
      residencia?.municipioResidenciaId ?? null,
    ];
    const filas = await this.dataSource.query<Array<{ campo: string }>>(
      `SELECT campo FROM (
        SELECT 'paisEmisorId' campo WHERE $1::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.pais WHERE pais_id=$1::bigint)
        UNION ALL SELECT 'estadoCivilId' WHERE $2::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.estado_civil WHERE estado_civil_id=$2::bigint)
        UNION ALL SELECT 'ocupacionId' WHERE $3::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.ocupacion WHERE ocupacion_id=$3::bigint)
        UNION ALL SELECT 'nivelEstudioId' WHERE $4::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.nivel_estudio WHERE nivel_estudio_id=$4::bigint)
        UNION ALL SELECT 'paisOrigenId' WHERE $5::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.pais WHERE pais_id=$5::bigint)
        UNION ALL SELECT 'departamentoOrigenId' WHERE $6::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.departamento WHERE departamento_id=$6::bigint AND pais_id=$5::bigint)
        UNION ALL SELECT 'municipioOrigenId' WHERE $7::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.municipio WHERE municipio_id=$7::bigint AND departamento_id=$6::bigint)
        UNION ALL SELECT 'residencia.paisResidenciaId' WHERE $8::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.pais WHERE pais_id=$8::bigint)
        UNION ALL SELECT 'residencia.departamentoResidenciaId' WHERE $9::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.departamento WHERE departamento_id=$9::bigint AND pais_id=$8::bigint)
        UNION ALL SELECT 'residencia.municipioResidenciaId' WHERE $10::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.municipio WHERE municipio_id=$10::bigint AND departamento_id=$9::bigint)
      ) validaciones`,
      parametros,
    );
    return [...new Set(filas.map((fila) => fila.campo))];
  }

  async actualizar(id: string, entrada: ActualizarBeneficiariaDto) {
    return this.dataSource.transaction(async (manager) => {
      await this.prepararAuditoria(manager, entrada.motivo);
      const repositorio = manager.getRepository(BeneficiariaEntity);
      const beneficiaria = await repositorio.findOne({
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!beneficiaria) return { estado: "NO_ENCONTRADA" as const };
      if (beneficiaria.version !== entrada.version) {
        return { estado: "CONFLICTO_VERSION" as const };
      }
      if (entrada.tipoDocumento && entrada.numeroDocumento) {
        const numero =
          entrada.tipoDocumento === "DPI_CUI"
            ? entrada.numeroDocumento.replace(/\D/g, "")
            : entrada.numeroDocumento.trim();
        const duplicada = await manager
          .getRepository(DocumentoIdentificacionBeneficiariaEntity)
          .findOne({
            where: { tipoDocumento: entrada.tipoDocumento, numero },
          });
        if (duplicada && duplicada.beneficiariaId !== id)
          return { estado: "CUI_DUPLICADO" as const };
      }
      const residenciaId = await this.guardarResidencia(
        manager,
        entrada.residencia,
        beneficiaria.residenciaId,
      );
      const lugarOcupacionId = await this.guardarLugarOcupacion(
        manager,
        entrada.lugarOcupacion,
        beneficiaria.lugarOcupacionId,
      );
      Object.assign(beneficiaria, {
        ...(entrada.nombre !== undefined && { nombre: entrada.nombre.trim() }),
        ...(entrada.fechaNacimiento !== undefined && {
          fechaNacimiento: entrada.fechaNacimiento,
        }),
        ...(entrada.alfabetismo !== undefined && {
          alfabetismo: entrada.alfabetismo,
        }),
        ...(entrada.ocupacionId !== undefined && {
          ocupacionId: entrada.ocupacionId,
        }),
        ...(entrada.enfermedadPermanente !== undefined && {
          enfermedadPermanente: entrada.enfermedadPermanente,
        }),
        ...(entrada.nombreEnfermedad !== undefined && {
          nombreEnfermedad: entrada.nombreEnfermedad.trim(),
        }),
        ...(entrada.tipoTratamiento !== undefined && {
          tipoTratamiento: entrada.tipoTratamiento.trim(),
        }),
        ...(entrada.otrosPadecimientos !== undefined && {
          otrosPadecimientos: entrada.otrosPadecimientos.trim(),
        }),
        ...(entrada.estadoCivilId !== undefined && {
          estadoCivilId: entrada.estadoCivilId,
        }),
        ...(entrada.nivelEstudioId !== undefined && {
          nivelEstudioId: entrada.nivelEstudioId,
        }),
        ...(entrada.estudiaActualmente !== undefined && {
          estudiaActualmente: entrada.estudiaActualmente,
        }),
        ...(entrada.residencia !== undefined && { residenciaId }),
        ...(entrada.lugarOcupacion !== undefined && { lugarOcupacionId }),
      });
      if (
        entrada.paisOrigenId !== undefined ||
        entrada.departamentoOrigenId !== undefined ||
        entrada.municipioOrigenId !== undefined
      ) {
        beneficiaria.paisOrigenId =
          entrada.municipioOrigenId || entrada.departamentoOrigenId
            ? null
            : (entrada.paisOrigenId ?? null);
        beneficiaria.departamentoOrigenId = entrada.municipioOrigenId
          ? null
          : (entrada.departamentoOrigenId ?? null);
        beneficiaria.municipioOrigenId = entrada.municipioOrigenId ?? null;
      }
      await repositorio.save(beneficiaria);
      await this.guardarDocumentoIdentificacion(manager, id, entrada);
      return {
        estado: "ACTUALIZADA" as const,
        beneficiaria: await repositorio.findOneByOrFail({ id }),
      };
    });
  }

  async cambiarEstado(
    beneficiariaId: string,
    activo: boolean,
    entrada: CambiarEstadoDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await this.prepararAuditoria(manager, entrada.motivo);
      const repositorio = manager.getRepository(ExpedienteEntity);
      const expediente = await repositorio.findOne({
        where: { beneficiariaId },
        lock: { mode: "pessimistic_write" },
      });
      if (!expediente) return { estado: "NO_ENCONTRADA" as const };
      if (expediente.version !== entrada.version) {
        return { estado: "CONFLICTO_VERSION" as const };
      }
      if (expediente.activo === activo)
        return { estado: "SIN_CAMBIO" as const };
      expediente.activo = activo;
      expediente.inactivadoEn = activo ? null : new Date();
      expediente.motivoInactivacion = activo ? null : entrada.motivo;
      await repositorio.save(expediente);
      return {
        estado: "ACTUALIZADA" as const,
        expediente: await repositorio.findOneByOrFail({ beneficiariaId }),
      };
    });
  }

  async historial(beneficiariaId: string) {
    return this.dataSource.query<
      Array<{
        id: string;
        recurso: string;
        operacion: string;
        motivo: string | null;
        registradoEn: Date;
      }>
    >(
      `SELECT r.id::text AS id, r.tabla AS recurso, r.operacion,
              r.motivo, r.registrado_en AS "registradoEn"
       FROM new_horizons.revision_registro r
       WHERE (r.tabla = 'beneficiaria' AND r.registro_id = $1)
          OR (r.tabla = 'expediente' AND r.registro_id = (
                SELECT id_expediente::text FROM new_horizons.expediente
                WHERE beneficiaria_id = $1::bigint
              ))
       ORDER BY r.registrado_en DESC, r.id DESC`,
      [beneficiariaId],
    );
  }

  async buscarCoincidencias(
    filtros: BuscarCoincidenciasDto,
  ): Promise<BeneficiariaEntity[]> {
    const consulta = this.repository
      .createQueryBuilder("beneficiaria")
      .orderBy("beneficiaria.id_beneficiaria", "ASC")
      .take(20);

    if (filtros.cui?.trim()) {
      consulta.andWhere(
        `EXISTS (SELECT 1 FROM new_horizons.documento_identificacion_beneficiaria documento
          WHERE documento.beneficiaria_id=beneficiaria.id_beneficiaria
            AND regexp_replace(documento.numero, '[^0-9]', '', 'g') = :cui)`,
        {
          cui: filtros.cui.replace(/\D/g, ""),
        },
      );
    }
    if (filtros.nombre?.trim()) {
      consulta.andWhere("beneficiaria.nombre ILIKE :nombre", {
        nombre: `%${filtros.nombre.trim()}%`,
      });
    }
    if (filtros.fechaNacimiento) {
      consulta.andWhere("beneficiaria.fecha_nac = :fechaNacimiento", {
        fechaNacimiento: filtros.fechaNacimiento,
      });
    }
    return this.cargarDocumentosPrioritarios(await consulta.getMany());
  }
}
