import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager, In, IsNull } from "typeorm";
import { auditedTransaction } from "../../../../common/database/audited-transaction";
import { ListaDto } from "../../../../common/dto/pagina.dto";
import { ErrorApi } from "../../../../common/errors/error-api";
import { ExpedienteEntity } from "../../../beneficiarias";
import { NinoEntity } from "../../../ninos";
import {
  CrearPadreGuarderiaDto,
  EditarPadreGuarderiaDto,
} from "../dto/padre-guarderia.dto";
import {
  PadreNinoEntity,
  PersonaRelacionadaEntity,
} from "../entities/padre-nino.entity";

type CamposPersona = Pick<
  PersonaRelacionadaEntity,
  "nombre" | "cui" | "tipoDocumento" | "telefono" | "direccion"
>;

@Injectable()
export class GuarderiaPadresRepository {
  constructor(private readonly data: DataSource) {}

  /** La paternidad pertenece al niño, no a una versión de una ficha de área. */
  private async contexto(
    manager: EntityManager,
    beneficiariaId: string,
    ninoId: string,
    escritura = false,
  ) {
    const expediente = await manager.getRepository(ExpedienteEntity).findOne({
      where: { beneficiariaId },
      ...(escritura ? { lock: { mode: "pessimistic_read" as const } } : {}),
    });
    if (!expediente) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
    const nino = await manager.getRepository(NinoEntity).findOne({
      where: { id: ninoId, expedienteId: expediente.id },
      ...(escritura ? { lock: { mode: "pessimistic_read" as const } } : {}),
    });
    if (!nino) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
    if (escritura && (!expediente.activo || !nino.activo))
      throw new ErrorApi("ESTADO_NO_PERMITIDO");
  }

  private presentar(padre: PadreNinoEntity, persona: PersonaRelacionadaEntity) {
    return {
      id: padre.id,
      ninoId: padre.ninoId,
      tipoVinculo: padre.tipoVinculo,
      nombre: persona.nombre,
      cui: persona.cui,
      telefono: persona.telefono,
      direccion: persona.direccion,
      creadoEn: padre.creadoEn,
      actualizadoEn: padre.actualizadoEn,
      version: padre.version,
    };
  }

  async listar(beneficiariaId: string, ninoId: string, filtro: ListaDto) {
    return this.data.transaction("REPEATABLE READ", async (manager) => {
      await this.contexto(manager, beneficiariaId, ninoId);
      const [padres, total] = await manager
        .getRepository(PadreNinoEntity)
        .findAndCount({
          where: { ninoId },
          order: { id: "ASC" },
          skip: (filtro.pagina - 1) * filtro.limite,
          take: filtro.limite,
        });
      const personas = padres.length
        ? await manager
            .getRepository(PersonaRelacionadaEntity)
            .findBy({ id: In(padres.map((padre) => padre.personaId)) })
        : [];
      const porId = new Map(personas.map((persona) => [persona.id, persona]));
      return {
        datos: padres.map((padre) => {
          const persona = porId.get(padre.personaId);
          if (!persona) throw new ErrorApi("RELACION_INCOMPATIBLE");
          return this.presentar(padre, persona);
        }),
        total,
        pagina: filtro.pagina,
        limite: filtro.limite,
      };
    });
  }

  /** Serializa capturas del mismo CUI aunque todavía no exista una fila que bloquear. */
  private async bloquearCui(manager: EntityManager, cui: string) {
    await manager.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1,0))",
      [`persona_relacionada:DPI_CUI:${cui}`],
    );
  }

  private buscarDpi(manager: EntityManager, cui: string, bloquear = false) {
    return manager.getRepository(PersonaRelacionadaEntity).findOne({
      where: [
        { cui, tipoDocumento: "DPI_CUI" },
        { cui, tipoDocumento: IsNull() },
      ],
      ...(bloquear ? { lock: { mode: "pessimistic_write" as const } } : {}),
    });
  }

  private hayConflicto(
    actual: PersonaRelacionadaEntity,
    input: CrearPadreGuarderiaDto,
  ) {
    return (
      actual.nombre !== input.nombre ||
      (input.telefono != null &&
        actual.telefono != null &&
        actual.telefono !== input.telefono) ||
      (input.direccion != null &&
        actual.direccion != null &&
        actual.direccion !== input.direccion)
    );
  }

  /** Reutiliza un DPI exacto y sólo completa datos antes desconocidos. */
  private async resolverPersona(
    manager: EntityManager,
    input: CrearPadreGuarderiaDto,
  ) {
    const repo = manager.getRepository(PersonaRelacionadaEntity);
    if (input.cui) {
      await this.bloquearCui(manager, input.cui);
      const existente = await this.buscarDpi(manager, input.cui, true);
      if (existente) {
        if (this.hayConflicto(existente, input))
          throw new ErrorApi("REGISTRO_DUPLICADO");
        const completar = {
          ...(existente.tipoDocumento == null && {
            tipoDocumento: "DPI_CUI" as const,
          }),
          ...(existente.telefono == null &&
            input.telefono != null && { telefono: input.telefono }),
          ...(existente.direccion == null &&
            input.direccion != null && { direccion: input.direccion }),
        };
        if (Object.keys(completar).length) {
          await repo.update({ id: existente.id }, completar);
          return repo.findOneByOrFail({ id: existente.id });
        }
        return existente;
      }
    }
    return repo.save(
      repo.create({
        nombre: input.nombre,
        cui: input.cui ?? null,
        tipoDocumento: input.cui ? "DPI_CUI" : null,
        otroTipoDocumento: null,
        telefono: input.telefono ?? null,
        direccion: input.direccion ?? null,
      }),
    );
  }

  crear(beneficiariaId: string, ninoId: string, input: CrearPadreGuarderiaDto) {
    return auditedTransaction(
      this.data,
      "Registro de paternidad desde Guardería",
      async (manager) => {
        await this.contexto(manager, beneficiariaId, ninoId, true);
        const persona = await this.resolverPersona(manager, input);
        const repo = manager.getRepository(PadreNinoEntity);
        if (
          await repo.findOneBy({
            ninoId,
            personaId: persona.id,
            tipoVinculo: input.tipoVinculo,
          })
        )
          throw new ErrorApi("REGISTRO_DUPLICADO");
        const padre = await repo.save(
          repo.create({
            ninoId,
            personaId: persona.id,
            tipoVinculo: input.tipoVinculo,
          }),
        );
        return this.presentar(padre, persona);
      },
    );
  }

  private camposEdicion(
    actual: PersonaRelacionadaEntity,
    input: EditarPadreGuarderiaDto,
  ): Partial<CamposPersona> {
    const campos: Partial<CamposPersona> = { nombre: input.nombre };
    if (input.cui !== undefined) {
      campos.cui = input.cui;
      campos.tipoDocumento = input.cui ? "DPI_CUI" : null;
    }
    if (input.telefono !== undefined) campos.telefono = input.telefono;
    if (input.direccion !== undefined) campos.direccion = input.direccion;
    return Object.fromEntries(
      Object.entries(campos).filter(
        ([key, value]) => actual[key as keyof CamposPersona] !== value,
      ),
    );
  }

  editar(
    beneficiariaId: string,
    ninoId: string,
    id: string,
    input: EditarPadreGuarderiaDto,
  ) {
    return auditedTransaction(this.data, input.motivo, async (manager) => {
      await this.contexto(manager, beneficiariaId, ninoId, true);
      const padres = manager.getRepository(PadreNinoEntity);
      const padre = await padres.findOne({
        where: { id, ninoId },
        lock: { mode: "pessimistic_write" },
      });
      if (!padre) throw new ErrorApi("REGISTRO_NO_ENCONTRADO");
      if (padre.version !== input.version)
        throw new ErrorApi("VERSION_DESACTUALIZADA");

      const personas = manager.getRepository(PersonaRelacionadaEntity);
      const persona = await personas.findOne({
        where: { id: padre.personaId },
        lock: { mode: "pessimistic_write" },
      });
      if (!persona) throw new ErrorApi("RELACION_INCOMPATIBLE");
      if (input.cui && input.cui !== persona.cui) {
        await this.bloquearCui(manager, input.cui);
        const otra = await this.buscarDpi(manager, input.cui);
        if (otra && otra.id !== persona.id)
          throw new ErrorApi("REGISTRO_DUPLICADO");
      }
      const duplicado = await padres.findOneBy({
        ninoId,
        personaId: persona.id,
        tipoVinculo: input.tipoVinculo,
      });
      if (duplicado && duplicado.id !== padre.id)
        throw new ErrorApi("REGISTRO_DUPLICADO");

      const camposPersona = this.camposEdicion(persona, input);
      const cambiaVinculo = padre.tipoVinculo !== input.tipoVinculo;
      if (!cambiaVinculo && !Object.keys(camposPersona).length)
        throw new ErrorApi("SOLICITUD_SIN_CAMBIOS");
      if (Object.keys(camposPersona).length)
        await personas.update({ id: persona.id }, camposPersona);
      const resultado = await padres.update(
        { id, ninoId, version: input.version },
        { tipoVinculo: input.tipoVinculo },
      );
      if (resultado.affected !== 1)
        throw new ErrorApi("VERSION_DESACTUALIZADA");
      return this.presentar(
        await padres.findOneByOrFail({ id, ninoId }),
        await personas.findOneByOrFail({ id: persona.id }),
      );
    });
  }
}
