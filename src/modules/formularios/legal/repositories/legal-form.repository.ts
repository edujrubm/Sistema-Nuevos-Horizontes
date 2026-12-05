import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

import { ExpedienteEntity } from "../../../beneficiarias";

import { ActualizarFormularioDto } from "../../shared/dto/actualizar-formulario.dto";
import { CrearFormularioDto } from "../../shared/dto/crear-formulario.dto";
import { ListarFormulariosDto } from "../../shared/dto/listar-formularios.dto";

import { FormularioAreaEntity } from "../../shared/entities/formulario-area.entity";
import {
  EstadoFormularioEntity,
  ProfesionalFormularioEntity,
} from "../../shared/entities/formulario-catalogos.entity";
import { TipoFormularioEntity } from "../../shared/entities/tipo-formulario.entity";
import { identidadBeneficiariaAlAtender } from "../../shared/identidad-atencion";

import type { FormularioAreaRow } from "../../shared/contracts/formulario-area-row";
import { FichaLegal } from "../entities/ficha-legal.entity";
import type {
  EstadosFormulario,
  FormularioAdapter,
  PrepararAuditoriaFormulario,
} from "../../shared/contracts/formulario-adapter";
import {
  listarFichasLegales,
  obtenerFichaLegal,
} from "./legal-form-lectura.queries";

function result<T extends string>(
  estado: T,
  formulario: FormularioAreaRow | null = null,
) {
  return { estado, formulario };
}

/** Persistencia ORM de la ficha legal para el motor de formularios. */
@Injectable()
export class LegalFormRepository implements FormularioAdapter {
  constructor(private readonly data: DataSource) {}

  async handles(id: string, manager = this.data.manager) {
    return manager
      .getRepository(FormularioAreaEntity)
      .exists({ where: { id, tipo: "LEGAL" } });
  }

  async get(
    id: string,
    manager = this.data.manager,
  ): Promise<FormularioAreaRow | null> {
    return obtenerFichaLegal(manager, id);
  }

  /**
   * Recupera cabeceras, detalles y áreas por lotes.
   * Conserva un registro adicional para calcular la siguiente página.
   */
  async list(
    beneficiaryId: string,
    filter: ListarFormulariosDto,
    discarded: string,
  ): Promise<FormularioAreaRow[]> {
    return listarFichasLegales(this.data, beneficiaryId, filter, discarded);
  }

  /** Crea cabecera y detalle dentro de la misma transacción. */
  async create(
    beneficiaryId: string,
    input: CrearFormularioDto,
    states: EstadosFormulario,
    prepare: PrepararAuditoriaFormulario,
  ) {
    return this.data.transaction(async (manager) => {
      const actor = await prepare(manager, "Creación de formulario de área");

      const existeEstado = await manager
        .getRepository(EstadoFormularioEntity)
        .exists({
          where: { codigo: states.borrador },
        });

      if (!existeEstado) {
        return result("CATALOGO_ESTADO_NO_CONFIGURADO");
      }

      const type = await manager.getRepository(TipoFormularioEntity).findOne({
        where: { codigo: "LEGAL" },
      });

      if (!type) return result("TIPO_NO_ENCONTRADO");

      const record = await manager.getRepository(ExpedienteEntity).findOne({
        where: {
          beneficiariaId: beneficiaryId,
          activo: true,
        },
      });

      if (!record) return result("SIN_EXPEDIENTE");

      const existeProfesional = await manager
        .getRepository(ProfesionalFormularioEntity)
        .exists({
          where: { id: input.profesionalId },
        });

      if (!existeProfesional) {
        return result("PROFESIONAL_NO_ENCONTRADO");
      }

      const identity = await identidadBeneficiariaAlAtender(
        manager,
        beneficiaryId,
      );
      if (!identity) return result("SIN_EXPEDIENTE");

      const header = await manager.getRepository(FormularioAreaEntity).save({
        expedienteId: record.id,
        tipo: "LEGAL",
        estadoCodigo: states.borrador,
        fechaAtencion: new Date(input.fechaAtencion),
        profesionalId: input.profesionalId,
        capturadoPor: actor.usuarioId,
        ...identity,
      });

      await manager.getRepository(FichaLegal).save({
        ...input.detalle,
        formularioId: header.id,
      });

      return result("CREADO", await this.get(header.id, manager));
    });
  }

  /** Bloquea la cabecera antes de comprobar estado y versión. */
  async update(
    id: string,
    input: ActualizarFormularioDto,
    states: EstadosFormulario,
    prepare: PrepararAuditoriaFormulario,
  ) {
    return this.data.transaction(async (manager) => {
      await prepare(manager, input.motivo);

      const header = await manager.getRepository(FormularioAreaEntity).findOne({
        where: { id, tipo: "LEGAL" },
        lock: { mode: "pessimistic_write" },
      });

      if (!header) return result("NO_ENCONTRADO");

      if (header.estadoCodigo !== states.borrador) {
        return result("NO_ES_BORRADOR");
      }

      if (header.version !== input.version) {
        return result("CONFLICTO_VERSION");
      }

      if (input.profesionalId) {
        const existeProfesional = await manager
          .getRepository(ProfesionalFormularioEntity)
          .exists({
            where: { id: input.profesionalId },
          });

        if (!existeProfesional) {
          return result("PROFESIONAL_NO_ENCONTRADO");
        }
      }

      if (input.fechaAtencion || input.profesionalId) {
        await manager.getRepository(FormularioAreaEntity).update(
          { id },
          {
            ...(input.fechaAtencion
              ? {
                  fechaAtencion: new Date(input.fechaAtencion),
                }
              : {}),
            ...(input.profesionalId
              ? {
                  profesionalId: input.profesionalId,
                }
              : {}),
            motivoCambio: input.motivo,
          },
        );
      }

      if (input.detalle && Object.keys(input.detalle).length > 0) {
        await manager
          .getRepository(FichaLegal)
          .update({ formularioId: id }, input.detalle);
      }

      return result("ACTUALIZADO", await this.get(id, manager));
    });
  }

  async transition(
    id: string,
    version: number,
    reason: string,
    target: "CONFIRMADO" | "DESCARTADO",
    states: EstadosFormulario,
    prepare: PrepararAuditoriaFormulario,
  ) {
    return this.data.transaction(async (manager) => {
      await prepare(manager, reason);

      const state =
        target === "CONFIRMADO" ? states.confirmado : states.descartado;

      const existeEstado = await manager
        .getRepository(EstadoFormularioEntity)
        .exists({
          where: { codigo: state },
        });

      if (!existeEstado) {
        return result("CATALOGO_ESTADO_NO_CONFIGURADO");
      }

      const header = await manager.getRepository(FormularioAreaEntity).findOne({
        where: { id, tipo: "LEGAL" },
        lock: { mode: "pessimistic_write" },
      });

      if (!header) return result("NO_ENCONTRADO");

      if (header.estadoCodigo !== states.borrador) {
        return result(
          target === "CONFIRMADO" ? "YA_CONFIRMADO" : "NO_ES_BORRADOR",
        );
      }

      if (header.version !== version) {
        return result("CONFLICTO_VERSION");
      }

      await manager.getRepository(FormularioAreaEntity).update(
        { id },
        {
          estadoCodigo: state,
          motivoCambio: reason,
        },
      );

      return result(target, await this.get(id, manager));
    });
  }
}
