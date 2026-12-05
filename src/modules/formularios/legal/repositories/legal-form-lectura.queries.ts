import { InternalServerErrorException } from "@nestjs/common";
import { DataSource, EntityManager, In, MoreThan, Not } from "typeorm";

import { ExpedienteEntity } from "../../../beneficiarias";
import type { FormularioAreaRow } from "../../shared/contracts/formulario-area-row";
import { ListarFormulariosDto } from "../../shared/dto/listar-formularios.dto";
import { FormularioAreaEntity } from "../../shared/entities/formulario-area.entity";
import { AreaFormularioEntity } from "../../shared/entities/formulario-catalogos.entity";
import { TipoFormularioEntity } from "../../shared/entities/tipo-formulario.entity";
import { FichaLegal } from "../entities/ficha-legal.entity";

/** Proyecta una cabecera y su detalle legal al contrato compartido. */
function presentarFichaLegal(
  header: FormularioAreaEntity,
  detail: FichaLegal,
  type: TipoFormularioEntity,
  area: AreaFormularioEntity,
): FormularioAreaRow {
  const { formularioId: _id, ...detalle } = detail;
  return {
    id: header.id,
    expedienteId: header.expedienteId,
    ninoId: header.ninoId,
    areaId: type.areaId,
    area: area.nombre,
    tipo: "LEGAL",
    estado: header.estadoCodigo,
    fechaAtencion: header.fechaAtencion,
    profesionalId: header.profesionalId,
    capturadoPor: header.capturadoPor,
    creadoEn: header.creadoEn,
    actualizadoEn: header.actualizadoEn,
    version: header.version,
    detalle,
    examenMental: null,
  };
}

/** Recupera una ficha legal completa dentro del ejecutor indicado. */
export async function obtenerFichaLegal(manager: EntityManager, id: string) {
  const header = await manager
    .getRepository(FormularioAreaEntity)
    .findOne({ where: { id, tipo: "LEGAL" } });
  if (!header) return null;

  const detail = await manager
    .getRepository(FichaLegal)
    .findOne({ where: { formularioId: id } });
  const type = await manager
    .getRepository(TipoFormularioEntity)
    .findOne({ where: { codigo: header.tipo } });
  const area = type
    ? await manager
        .getRepository(AreaFormularioEntity)
        .findOne({ where: { id: type.areaId } })
    : null;
  if (!detail || !type || !area) return null;
  return presentarFichaLegal(header, detail, type, area);
}

/** Recupera por lotes las fichas legales y conserva una fila para paginación. */
export function listarFichasLegales(
  data: DataSource,
  beneficiaryId: string,
  filter: ListarFormulariosDto,
  discarded: string,
) {
  return data.transaction("REPEATABLE READ", async (manager) => {
    const record = await manager.getRepository(ExpedienteEntity).findOne({
      where: { beneficiariaId: beneficiaryId },
    });
    if (!record) return [];

    const type = await manager
      .getRepository(TipoFormularioEntity)
      .findOne({ where: { codigo: "LEGAL" } });
    if (!type || (filter.areaId && filter.areaId !== type.areaId)) return [];

    const headers = await manager.getRepository(FormularioAreaEntity).find({
      where: {
        expedienteId: record.id,
        tipo: "LEGAL",
        estadoCodigo: Not(discarded),
        ...(filter.cursor ? { id: MoreThan(filter.cursor) } : {}),
      },
      order: { id: "ASC" },
      take: filter.limite + 1,
    });
    if (headers.length === 0) return [];

    const detalles = await manager.getRepository(FichaLegal).find({
      where: { formularioId: In(headers.map((header) => header.id)) },
    });
    const area = await manager
      .getRepository(AreaFormularioEntity)
      .findOne({ where: { id: type.areaId } });
    if (!area)
      throw new InternalServerErrorException(
        "No se pudo recuperar el área de las fichas legales.",
      );

    const detallesPorId = new Map(
      detalles.map((detalle) => [detalle.formularioId, detalle]),
    );
    return headers.map((header) => {
      const detalle = detallesPorId.get(header.id);
      if (!detalle)
        throw new InternalServerErrorException(
          "No se pudo recuperar la información completa de las fichas legales.",
        );
      return presentarFichaLegal(header, detalle, type, area);
    });
  });
}
