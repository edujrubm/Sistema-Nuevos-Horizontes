import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DataSource, EntityManager } from "typeorm";

import { ActualizarFormularioDto } from "./dto/actualizar-formulario.dto";
import { CrearFormularioDto } from "./dto/crear-formulario.dto";
import { ListarFormulariosDto } from "./dto/listar-formularios.dto";
import { FormularioAdapterRegistry } from "./formulario-adapter.registry";
import { FormularioAreaEntity } from "./entities/formulario-area.entity";
import { TipoFormularioEntity } from "./entities/tipo-formulario.entity";
import {
  CodigoTipoFormulario,
  DefinicionTipoFormulario,
  TIPOS_FORMULARIO,
} from "./formulario-tipos";
import {
  listarEstadosFormulario,
  listarFormulariosGenericos,
  listarTiposFormulario,
  obtenerFormularioGenerico,
} from "./formulario-shared-lectura.queries";
import {
  actualizarDetalleFormulario,
  buscarExpedienteFormulario,
  buscarNinoFormulario,
  estadoFormularioExiste,
  insertarCabeceraFormulario,
  insertarDetalleFormulario,
  insertarExamenMental,
  profesionalFormularioExiste,
  SujetoFormulario,
} from "./formulario-shared-persistencia.queries";

interface ContextoAuditoria {
  usuarioId: string;
  empleadoId: string;
}

/** Orquesta el flujo común y delega las variantes con adaptador especializado. */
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

  /** Configura actor y motivo en la conexión de la transacción vigente. */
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

  /** Lista formularios mediante el adaptador específico o la consulta común. */
  async listar(beneficiariaId: string, filtro: ListarFormulariosDto) {
    const adaptador = this.adaptadores.obtener(filtro.tipo);
    if (adaptador)
      return adaptador.list(beneficiariaId, filtro, this.estadoDescartado);
    return listarFormulariosGenericos(
      this.dataSource,
      beneficiariaId,
      filtro,
      this.estadoDescartado,
    );
  }

  /** Obtiene un formulario respetando el adaptador responsable de su tipo. */
  async obtener(id: string, manager?: EntityManager) {
    const adaptador = await this.adaptadores.buscarParaRegistro(id, manager);
    if (adaptador) return adaptador.get(id, manager);
    return obtenerFormularioGenerico(manager ?? this.dataSource.manager, id);
  }

  /** Crea cabecera y detalle dentro de una única transacción auditada. */
  async crear(beneficiariaId: string, entrada: CrearFormularioDto) {
    const adaptador = this.adaptadores.obtener(entrada.tipo);
    if (adaptador)
      return adaptador.create(
        beneficiariaId,
        entrada,
        this.configuracionEstados(),
        this.prepararAuditoria.bind(this),
      );
    return this.dataSource.transaction(async (manager) => {
      const auditor = await this.prepararAuditoria(
        manager,
        "Creación de formulario de área",
      );
      if (!(await estadoFormularioExiste(manager, this.estadoBorrador)))
        return { estado: "CATALOGO_ESTADO_NO_CONFIGURADO" as const };

      const tipo = await manager
        .getRepository(TipoFormularioEntity)
        .findOne({ where: { codigo: entrada.tipo } });
      if (!tipo) return { estado: "TIPO_NO_ENCONTRADO" as const };

      const expediente = await buscarExpedienteFormulario(
        manager,
        beneficiariaId,
      );
      if (!expediente || !expediente.activa)
        return { estado: "SIN_EXPEDIENTE" as const };

      let sujeto: SujetoFormulario = expediente;
      if (entrada.ninoId) {
        const nino = await buscarNinoFormulario(
          manager,
          entrada.ninoId,
          expediente.id,
        );
        if (!nino) return { estado: "NINO_NO_PERTENECE" as const };
        sujeto = nino;
      }
      if (!(await profesionalFormularioExiste(manager, entrada.profesionalId)))
        return { estado: "PROFESIONAL_NO_ENCONTRADO" as const };

      const formularioId = await insertarCabeceraFormulario(manager, {
        expedienteId: expediente.id,
        ninoId: entrada.ninoId ?? null,
        tipo: entrada.tipo,
        estado: this.estadoBorrador,
        fechaAtencion: entrada.fechaAtencion,
        profesionalId: entrada.profesionalId,
        capturadoPor: auditor.usuarioId,
        sujeto,
      });
      await insertarDetalleFormulario(
        manager,
        formularioId,
        entrada.tipo as CodigoTipoFormulario,
        entrada.detalle,
      );
      if (entrada.examenMental)
        await insertarExamenMental(manager, formularioId, entrada.examenMental);
      return {
        estado: "CREADO" as const,
        formulario: await this.obtener(formularioId, manager),
      };
    });
  }

  /** Actualiza únicamente un borrador con la versión bloqueada vigente. */
  async actualizar(id: string, entrada: ActualizarFormularioDto) {
    const adaptador = await this.adaptadores.buscarParaRegistro(id);
    if (adaptador)
      return adaptador.update(
        id,
        entrada,
        this.configuracionEstados(),
        this.prepararAuditoria.bind(this),
      );
    return this.dataSource.transaction(async (manager) => {
      await this.prepararAuditoria(manager, entrada.motivo);
      const formularios = manager.getRepository(FormularioAreaEntity);
      const formulario = await formularios.findOne({
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!formulario) return { estado: "NO_ENCONTRADO" as const };
      if (formulario.estadoCodigo !== this.estadoBorrador)
        return { estado: "NO_ES_BORRADOR" as const };
      if (formulario.version !== entrada.version)
        return { estado: "CONFLICTO_VERSION" as const };

      if (entrada.fechaAtencion || entrada.profesionalId) {
        if (
          entrada.profesionalId &&
          !(await profesionalFormularioExiste(manager, entrada.profesionalId))
        )
          return { estado: "PROFESIONAL_NO_ENCONTRADO" as const };
        await formularios.update(
          { id },
          {
            ...(entrada.fechaAtencion
              ? { fechaAtencion: new Date(entrada.fechaAtencion) }
              : {}),
            ...(entrada.profesionalId
              ? { profesionalId: entrada.profesionalId }
              : {}),
            motivoCambio: entrada.motivo,
          },
        );
      }
      if (entrada.detalle)
        await actualizarDetalleFormulario(
          manager,
          TIPOS_FORMULARIO[formulario.tipo as CodigoTipoFormulario].tabla,
          id,
          entrada.detalle,
        );
      if (entrada.examenMental)
        await actualizarDetalleFormulario(
          manager,
          "psicologia_examen_mental",
          id,
          entrada.examenMental,
          true,
        );
      return {
        estado: "ACTUALIZADO" as const,
        formulario: await this.obtener(id, manager),
      };
    });
  }

  /** Confirma un borrador válido conservando bloqueo, versión y auditoría. */
  async confirmar(id: string, version: number, motivo: string) {
    const adaptador = await this.adaptadores.buscarParaRegistro(id);
    if (adaptador)
      return adaptador.transition(
        id,
        version,
        motivo,
        "CONFIRMADO",
        this.configuracionEstados(),
        this.prepararAuditoria.bind(this),
      );
    return this.dataSource.transaction(async (manager) => {
      await this.prepararAuditoria(manager, motivo);
      if (!(await estadoFormularioExiste(manager, this.estadoConfirmado)))
        return { estado: "CATALOGO_ESTADO_NO_CONFIGURADO" as const };
      const formularios = manager.getRepository(FormularioAreaEntity);
      const formulario = await formularios.findOne({
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!formulario) return { estado: "NO_ENCONTRADO" as const };
      if (formulario.estadoCodigo !== this.estadoBorrador)
        return { estado: "YA_CONFIRMADO" as const };
      if (formulario.version !== version)
        return { estado: "CONFLICTO_VERSION" as const };
      const actual = await this.obtener(id, manager);
      if (actual) {
        const definicion: DefinicionTipoFormulario =
          TIPOS_FORMULARIO[actual.tipo];
        this.adaptadores.validarConfirmacion(
          actual.tipo,
          actual.detalle,
          Boolean(definicion.requiereValidacionConfirmacion),
        );
      }
      await formularios.update(
        { id },
        { estadoCodigo: this.estadoConfirmado, motivoCambio: motivo },
      );
      return {
        estado: "CONFIRMADO" as const,
        formulario: await this.obtener(id, manager),
      };
    });
  }

  /** Descarta lógicamente un borrador conservando su contenido histórico. */
  async descartar(id: string, version: number, motivo: string) {
    const adaptador = await this.adaptadores.buscarParaRegistro(id);
    if (adaptador)
      return adaptador.transition(
        id,
        version,
        motivo,
        "DESCARTADO",
        this.configuracionEstados(),
        this.prepararAuditoria.bind(this),
      );
    return this.dataSource.transaction(async (manager) => {
      await this.prepararAuditoria(manager, motivo);
      if (!(await estadoFormularioExiste(manager, this.estadoDescartado)))
        return { estado: "CATALOGO_ESTADO_NO_CONFIGURADO" as const };
      const formularios = manager.getRepository(FormularioAreaEntity);
      const formulario = await formularios.findOne({
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!formulario) return { estado: "NO_ENCONTRADO" as const };
      if (formulario.estadoCodigo !== this.estadoBorrador)
        return { estado: "NO_ES_BORRADOR" as const };
      if (formulario.version !== version)
        return { estado: "CONFLICTO_VERSION" as const };
      await formularios.update(
        { id },
        { estadoCodigo: this.estadoDescartado, motivoCambio: motivo },
      );
      return {
        estado: "DESCARTADO" as const,
        formulario: await this.obtener(id, manager),
      };
    });
  }

  /** Devuelve el catálogo de tipos con su área vigente. */
  async tipos() {
    return listarTiposFormulario(this.dataSource);
  }

  /** Devuelve los estados configurados para el flujo común. */
  async estados() {
    return listarEstadosFormulario(this.dataSource, [
      this.estadoBorrador,
      this.estadoConfirmado,
      this.estadoDescartado,
    ]);
  }

  configuracionEstados() {
    return {
      borrador: this.estadoBorrador,
      confirmado: this.estadoConfirmado,
      descartado: this.estadoDescartado,
    };
  }
}
