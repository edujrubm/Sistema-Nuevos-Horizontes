import { Injectable } from "@nestjs/common";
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
import { DocumentosIdentificacionRepository } from "./documentos-identificacion.repository";
import { DocumentoIdentificacionEntity } from "../entities/documento-identificacion.entity";
import { CategoriaResidencialEntity } from "../entities/categoria-residencial.entity";
import { ErrorPublicoException } from "../../../common/errors/error-publico.exception";
import { establecerActorAutenticado } from "../../../common/database/actor-autenticado";

type PerfilBasicoFila = Pick<BeneficiariaEntity, "id" | "nombre" | "fechaNacimiento" | "cui"> & {
  expedienteId: string;
  expedienteActivo: boolean;
};

@Injectable()
export class BeneficiariasRepository {
  private readonly documentos = new DocumentosIdentificacionRepository();
  constructor(
    @InjectRepository(BeneficiariaEntity)
    private readonly repository: Repository<BeneficiariaEntity>,
    private readonly dataSource: DataSource,
  ) {}

  /** Proyección de la matriz para perfiles, sin direcciones, notas ni contenido clínico. */
  private consultaPerfilBasico() {
    return this.repository.createQueryBuilder("beneficiaria")
      .innerJoin(ExpedienteEntity, "expediente", "expediente.beneficiaria_id = beneficiaria.id_beneficiaria")
      .select("beneficiaria.id_beneficiaria", "id")
      .addSelect("beneficiaria.nombre", "nombre")
      .addSelect("beneficiaria.fecha_nac::text", "fechaNacimiento")
      .addSelect("expediente.id_expediente", "expedienteId")
      .addSelect("expediente.activo", "expedienteActivo")
      .addSelect(
        `(SELECT d.numero FROM new_horizons.documento_identificacion_beneficiaria d
          WHERE d.beneficiaria_id=beneficiaria.id_beneficiaria AND d.tipo_documento='DPI_CUI'
          ORDER BY d.id LIMIT 1)`,
        "cui",
      );
  }

  async listar(filtros: ListarBeneficiariasDto) {
    const consulta = this.consultaPerfilBasico()
      .orderBy("beneficiaria.id_beneficiaria", "ASC")
      .limit(filtros.limite + 1);
    if (filtros.cursor) {
      consulta.andWhere("beneficiaria.id_beneficiaria > :cursor", { cursor: filtros.cursor });
    }
    if (filtros.nombre?.trim()) {
      consulta.andWhere("beneficiaria.nombre ILIKE :nombre", { nombre: `%${filtros.nombre.trim()}%` });
    }
    return consulta.getRawMany<PerfilBasicoFila>();
  }

  buscarPerfilBasico(id: string) {
    return this.consultaPerfilBasico()
      .where("beneficiaria.id_beneficiaria = :id", { id })
      .getRawOne<PerfilBasicoFila>();
  }

  async esPaisGuatemala(id: string) {
    const [pais] = await this.dataSource.query<Array<{ guatemala: boolean }>>(
      `SELECT lower(btrim(nombre)) = 'guatemala' AS guatemala
       FROM new_horizons.pais WHERE pais_id=$1::bigint`,
      [id],
    );
    return pais?.guatemala === true;
  }

  async buscarPorId(id: string): Promise<BeneficiariaEntity | null> {
    const beneficiaria = await this.repository.findOne({ where: { id } });
    return beneficiaria ? (await this.conDocumentos([beneficiaria]))[0] : null;
  }

  /** Una consulta por página evita multiplicar filas y perder la paginación. */
  private async conDocumentos(filas: BeneficiariaEntity[]) {
    const documentos = await this.documentos.listar(
      this.dataSource.manager,
      filas.map((fila) => fila.id),
    );
    return filas.map((fila) => {
      const documentosDpi = documentos.filter(
        (documento) =>
          documento.beneficiariaId === fila.id &&
          documento.tipoDocumento === "DPI_CUI",
      );
      if (documentosDpi.length > 1)
        throw new ErrorPublicoException(
          409,
          "RELACION_INCOMPATIBLE",
          "Se requiere identificar el documento que se desea consultar.",
        );
      const dpi = documentosDpi[0];
      return Object.assign(fila, {
        cui: dpi?.numero ?? null,
        paisCuiId: dpi?.paisEmisorId ?? null,
      });
    });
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
                  r.urbano, geografia.pais_id::text AS "paisResidenciaId",
                  geografia.departamento_id::text AS "departamentoResidenciaId",
                  geografia.municipio_id::text AS "municipioResidenciaId",
                  (SELECT jsonb_object_agg(m.campo,c.detalle)
                   FROM new_horizons.area_residencial_categoria c
                   JOIN (VALUES ('COLONIA','colonia'),('BARRIO_POPULAR','barrioPopular'),
                     ('ASENTAMIENTO','asentamiento'),('ZONA','zona'),('ALDEA','aldea'),
                     ('CASERIO','caserio'),('CANTON','canton'),('OTRO','otro')) m(codigo,campo)
                     ON m.codigo=c.categoria_codigo
                   WHERE c.residencia_id=r.id_residencia AND c.activo) AS "areaResidencial"
           FROM new_horizons.residencia r
           CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(
             r.pais_residencia_id,r.departamento_residencia_id,r.municipio_residencia_id) geografia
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
              f.lugar, f.fecha, f.estado, f.version
       FROM new_horizons.ficha_atencion f
       JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
       WHERE e.beneficiaria_id=$1::bigint AND f.tipo='INICIAL'
       ORDER BY (f.estado='BORRADOR') DESC, f.id_ficha_atencion DESC LIMIT 1`,
      [id],
    );
    return {
      beneficiaria,
      residencia,
      lugarOcupacion,
      expediente,
      fichaInicial,
    };
  }

  private async guardarAreaResidencial(
    manager: EntityManager,
    entrada: CrearResidenciaDto["areaResidencial"],
    residenciaId: string,
  ) {
    if (!entrada) return;
    const codigos = {
      colonia: "COLONIA",
      barrioPopular: "BARRIO_POPULAR",
      asentamiento: "ASENTAMIENTO",
      zona: "ZONA",
      aldea: "ALDEA",
      caserio: "CASERIO",
      canton: "CANTON",
      otro: "OTRO",
    } as const;
    const repository = manager.getRepository(CategoriaResidencialEntity);
    const actuales = await repository.find({ where: { residenciaId } });
    for (const [campo, codigo] of Object.entries(codigos)) {
      const detalle = entrada[campo as keyof typeof codigos]?.trim();
      const actual = actuales.find((categoria) => categoria.codigo === codigo);
      // Sustituir el bloque desactiva categorías omitidas, sin borrar su auditoría.
      if (actual) {
        if (detalle) {
          actual.detalle = detalle;
          actual.activo = true;
        } else actual.activo = false;
        await repository.save(actual);
      } else if (detalle) {
        await repository.save(
          repository.create({ residenciaId, codigo, detalle, activo: true }),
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
      entrada.paisResidenciaId ?? null,
      entrada.departamentoResidenciaId ?? null,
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
        entrada.areaResidencial,
        actualId,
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
      entrada.areaResidencial,
      fila.id,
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

  async crear(entrada: CrearBeneficiariaDto, actorId: string) {
    return this.dataSource
      .transaction(async (manager) => {
        await establecerActorAutenticado(
          manager,
          actorId,
          "Registro inicial de beneficiaria",
        );
        const repositorio = manager.getRepository(BeneficiariaEntity);
        if (entrada.cui) {
          const cuiNormalizado = entrada.cui.replace(/\D/g, "");
          const [duplicada] = await manager.query<Array<{ id: string }>>(
            `SELECT beneficiaria_id::text AS id
             FROM new_horizons.documento_identificacion_beneficiaria
             WHERE tipo_documento='DPI_CUI' AND regexp_replace(numero, '[^0-9]', '', 'g') = $1
             LIMIT 1`,
            [cuiNormalizado],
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
            estudiaActualmente: entrada.estudiaActualmente ?? null,
            paisOrigenId: entrada.paisOrigenId ?? null,
            departamentoOrigenId: entrada.departamentoOrigenId ?? null,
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
          }),
        );
        const expediente = await manager.getRepository(ExpedienteEntity).save({
          beneficiariaId: beneficiaria.id,
        });
        if (entrada.cui)
          await this.documentos.registrar(manager, {
            beneficiariaId: beneficiaria.id,
            tipoDocumento: "DPI_CUI",
            numero: entrada.cui.replace(/\D/g, ""),
            paisEmisorId: entrada.paisCuiId,
          });
        const fichaInicial = await manager
          .getRepository(FichaInicialEntity)
          .save({
            tipo: "INICIAL",
            expedienteId: expediente.id,
            creadoPorUsuarioId: actorId,
            lugar: entrada.fichaInicial.lugar?.trim() ?? null,
            fecha: entrada.fichaInicial.fechaEntrevista
              ? new Date(
                  `${entrada.fichaInicial.fechaEntrevista}T12:00:00.000Z`,
                )
              : new Date(),
          });
        const identificacion =
          entrada.fichaInicial.seccionesIniciales?.identificacion ?? {};
        if (
          (identificacion.tipoDocumento === "PASAPORTE" ||
            identificacion.tipoDocumento === "OTRO") &&
          typeof identificacion.documentoAlternativo === "string"
        ) {
          await this.documentos.registrar(manager, {
            beneficiariaId: beneficiaria.id,
            tipoDocumento: identificacion.tipoDocumento,
            numero: identificacion.documentoAlternativo,
            otroTipoDocumento:
              typeof identificacion.otroTipoDocumento === "string"
                ? identificacion.otroTipoDocumento
                : null,
            paisEmisorId: entrada.paisCuiId,
          });
        }
        // La fotografía nace con la ficha y conserva lo declarado en esa atención.
        // El SELECT usa el mismo manager para que la auditoría y el alta sean atómicas.
        await manager.query(
          `INSERT INTO new_horizons.ficha_atencion_foto_demografica
           (ficha_atencion_id,nombre_atencion,fecha_nacimiento,estado_civil_id,nivel_estudio_id,
            alfabetismo,ocupacion_id,etnia_id,nacionalidad_pais_id,nacionalidad_declarada,
            pais_origen_id,departamento_origen_id,municipio_origen_id,
            pais_residencia_id,departamento_residencia_id,municipio_residencia_id,
            tipo_documento_atencion,documento_identificacion_atencion,otro_tipo_documento_atencion)
           SELECT $1::bigint,b.nombre,b.fecha_nac,b.estado_civil_id,b.nivel_estudio_id,
             b.alfabetismo,b.ocupacion_id,b.etnia_id,coalesce($6::bigint,b.nacionalidad_pais_id),b.nacionalidad_declarada,
             b.pais_origen_id,b.departamento_origen_id,b.municipio_origen_id,
             r.pais_residencia_id,r.departamento_residencia_id,r.municipio_residencia_id,
             $3,$4,$5
           FROM new_horizons.beneficiaria b LEFT JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
           WHERE b.id_beneficiaria=$2::bigint`,
          [
            fichaInicial.id,
            beneficiaria.id,
            entrada.cui
              ? "DPI_CUI"
              : ["PASAPORTE", "OTRO"].includes(
                    String(identificacion.tipoDocumento),
                  )
                ? identificacion.tipoDocumento
                : null,
            entrada.cui?.replace(/\D/g, "") ||
              identificacion.documentoAlternativo ||
              null,
            identificacion.tipoDocumento === "OTRO"
              ? (identificacion.otroTipoDocumento ?? null)
              : null,
            entrada.nacionalidadPaisId ?? null,
          ],
        );
        for (const [seccion, contenido] of Object.entries(
          entrada.fichaInicial.seccionesIniciales ?? {},
        )) {
          const narrativa = { ...contenido };
          if (seccion === "identificacion") {
            delete narrativa.tipoDocumento;
            delete narrativa.documentoAlternativo;
            delete narrativa.otroTipoDocumento;
          }
          await manager.query(
            `INSERT INTO new_horizons.ficha_atencion_seccion
            (ficha_atencion_id,seccion,contenido) VALUES ($1::bigint,$2,$3::jsonb)`,
            [fichaInicial.id, seccion, JSON.stringify(narrativa)],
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
    // Los antiguos IDs no tienen una equivalencia aprobada con los nuevos datos.
    const camposRetirados = ["tipoAcompananteId", "estadoEstudioId"] as const;
    const retirados = camposRetirados.filter(
      (campo) => entrada[campo] !== undefined,
    );
    if (retirados.length) return [...retirados];
    const residencia = entrada.residencia;
    const parametros = [
      entrada.paisCuiId ?? null,
      null,
      entrada.estadoCivilId ?? null,
      entrada.ocupacionId ?? null,
      entrada.nivelEstudioId ?? null,
      null,
      entrada.paisOrigenId ?? null,
      entrada.departamentoOrigenId ?? null,
      entrada.municipioOrigenId ?? null,
      residencia?.paisResidenciaId ?? null,
      residencia?.departamentoResidenciaId ?? null,
      residencia?.municipioResidenciaId ?? null,
      entrada.nacionalidadPaisId ?? null,
    ];
    const filas = await this.dataSource.query<Array<{ campo: string }>>(
      `SELECT campo FROM (
        SELECT 'paisCuiId' campo WHERE $1::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.pais WHERE pais_id=$1::bigint)
        UNION ALL SELECT 'tipoAcompananteId' WHERE $2::text IS NOT NULL
        UNION ALL SELECT 'estadoCivilId' WHERE $3::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.estado_civil WHERE estado_civil_id=$3::bigint)
        UNION ALL SELECT 'ocupacionId' WHERE $4::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.ocupacion WHERE ocupacion_id=$4::bigint)
        UNION ALL SELECT 'nivelEstudioId' WHERE $5::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.nivel_estudio WHERE nivel_estudio_id=$5::bigint)
        UNION ALL SELECT 'estadoEstudioId' WHERE $6::text IS NOT NULL
        UNION ALL SELECT 'paisOrigenId' WHERE $7::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.pais WHERE pais_id=$7::bigint)
        UNION ALL SELECT 'departamentoOrigenId' WHERE $8::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.departamento WHERE departamento_id=$8::bigint AND pais_id=$7::bigint)
        UNION ALL SELECT 'municipioOrigenId' WHERE $9::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.municipio WHERE municipio_id=$9::bigint AND departamento_id=$8::bigint)
        UNION ALL SELECT 'residencia.paisResidenciaId' WHERE $10::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.pais WHERE pais_id=$10::bigint)
        UNION ALL SELECT 'residencia.departamentoResidenciaId' WHERE $11::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.departamento WHERE departamento_id=$11::bigint AND pais_id=$10::bigint)
        UNION ALL SELECT 'residencia.municipioResidenciaId' WHERE $12::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.municipio WHERE municipio_id=$12::bigint AND departamento_id=$11::bigint)
        UNION ALL SELECT 'nacionalidadPaisId' WHERE $13::text IS NOT NULL AND NOT EXISTS
          (SELECT 1 FROM new_horizons.pais WHERE pais_id=$13::bigint)
      ) validaciones`,
      parametros,
    );
    return [...new Set(filas.map((fila) => fila.campo))];
  }

  async actualizar(id: string, entrada: ActualizarBeneficiariaDto, actorId: string) {
    if (
      entrada.estadoEstudioId !== undefined ||
      entrada.tipoAcompananteId !== undefined
    )
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "La solicitud utiliza campos retirados del perfil.",
      );
    return this.dataSource.transaction(async (manager) => {
      await establecerActorAutenticado(manager, actorId, entrada.motivo);
      const repositorio = manager.getRepository(BeneficiariaEntity);
      const beneficiaria = await repositorio.findOne({
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!beneficiaria) return { estado: "NO_ENCONTRADA" as const };
      if (beneficiaria.version !== entrada.version) {
        return { estado: "CONFLICTO_VERSION" as const };
      }
      if (entrada.cui) {
        const [duplicada] = await manager.query(
          `SELECT id FROM new_horizons.documento_identificacion_beneficiaria
           WHERE tipo_documento='DPI_CUI' AND numero=$1 AND beneficiaria_id<>$2::bigint LIMIT 1`,
          [entrada.cui.replace(/\D/g, ""), id],
        );
        if (duplicada) return { estado: "CUI_DUPLICADO" as const };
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
        ...(entrada.estudiaActualmente !== undefined && {
          estudiaActualmente: entrada.estudiaActualmente,
        }),
        ...(entrada.nombre !== undefined && { nombre: entrada.nombre.trim() }),
        ...(entrada.fechaNacimiento !== undefined && {
          fechaNacimiento: entrada.fechaNacimiento,
        }),
        ...(entrada.alfabetismo !== undefined && {
          alfabetismo: entrada.alfabetismo,
        }),
        ...(entrada.paisOrigenId !== undefined && {
          paisOrigenId: entrada.paisOrigenId,
        }),
        ...(entrada.departamentoOrigenId !== undefined && {
          departamentoOrigenId: entrada.departamentoOrigenId,
        }),
        ...(entrada.municipioOrigenId !== undefined && {
          municipioOrigenId: entrada.municipioOrigenId,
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
        ...(entrada.paisCuiId !== undefined && {
          paisCuiId: entrada.paisCuiId,
        }),
        ...(entrada.tipoAcompananteId !== undefined && {
          tipoAcompananteId: entrada.tipoAcompananteId,
        }),
        ...(entrada.estadoCivilId !== undefined && {
          estadoCivilId: entrada.estadoCivilId,
        }),
        ...(entrada.nivelEstudioId !== undefined && {
          nivelEstudioId: entrada.nivelEstudioId,
        }),
        ...(entrada.estadoEstudioId !== undefined && {
          estadoEstudioId: entrada.estadoEstudioId,
        }),
        ...(entrada.residencia !== undefined && { residenciaId }),
        ...(entrada.lugarOcupacion !== undefined && { lugarOcupacionId }),
      });
      await repositorio.save(beneficiaria);
      // La corrección conserva la identidad del registro y su versión auditada.
      if (entrada.cui) {
        const documentos = await this.documentos.listar(manager, [id]);
        const dpi = documentos.filter(
          (documento) => documento.tipoDocumento === "DPI_CUI",
        );
        if (dpi.length === 1) {
          dpi[0].numero = entrada.cui.replace(/\D/g, "");
          if (entrada.paisCuiId !== undefined)
            dpi[0].paisEmisorId = entrada.paisCuiId;
          await manager
            .getRepository(DocumentoIdentificacionEntity)
            .save(dpi[0]);
        } else if (!dpi.length) {
          await this.documentos.registrar(manager, {
            beneficiariaId: id,
            tipoDocumento: "DPI_CUI",
            numero: entrada.cui.replace(/\D/g, ""),
            paisEmisorId: entrada.paisCuiId,
          });
        } else {
          throw new Error(
            "La corrección requiere identificar el documento de origen.",
          );
        }
      }
      const actualizada = await repositorio.findOneByOrFail({ id });
      const documentos = await this.documentos.listar(manager, [id]);
      actualizada.cui =
        documentos.find((documento) => documento.tipoDocumento === "DPI_CUI")
          ?.numero ?? null;
      return {
        estado: "ACTUALIZADA" as const,
        beneficiaria: actualizada,
      };
    });
  }

  async cambiarEstado(
    beneficiariaId: string,
    activo: boolean,
    entrada: CambiarEstadoDto,
    actorId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await establecerActorAutenticado(manager, actorId, entrada.motivo);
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
      expediente.version += 1;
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
  ) {
    const consulta = this.consultaPerfilBasico()
      .orderBy("beneficiaria.id_beneficiaria", "ASC")
      .limit(20);

    if (filtros.cui?.trim()) {
      consulta.andWhere(
        `EXISTS (SELECT 1 FROM new_horizons.documento_identificacion_beneficiaria d
          WHERE d.beneficiaria_id=beneficiaria.id_beneficiaria AND d.tipo_documento='DPI_CUI'
          AND regexp_replace(d.numero, '[^0-9]', '', 'g') = :cui)`,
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
    return consulta.getRawMany<PerfilBasicoFila>();
  }
}
