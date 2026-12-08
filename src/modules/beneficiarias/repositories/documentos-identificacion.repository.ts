import { Injectable } from "@nestjs/common";
import { EntityManager, In, QueryFailedError } from "typeorm";
import { ErrorPublicoException } from "../../../common/errors/error-publico.exception";

import { DocumentoIdentificacionEntity } from "../entities/documento-identificacion.entity";

/** Opera con el manager del llamador para conservar la auditoría y atomicidad. */
@Injectable()
export class DocumentosIdentificacionRepository {
  async listar(manager: EntityManager, beneficiariaIds: string[]) {
    if (!beneficiariaIds.length) return [];
    return manager.getRepository(DocumentoIdentificacionEntity).find({
      where: { beneficiariaId: In(beneficiariaIds) },
      order: { id: "ASC" },
    });
  }

  async registrar(
    manager: EntityManager,
    entrada: {
      beneficiariaId: string;
      tipoDocumento: DocumentoIdentificacionEntity["tipoDocumento"];
      numero: string;
      paisEmisorId?: string | null;
      otroTipoDocumento?: string | null;
    },
  ) {
    const repository = manager.getRepository(DocumentoIdentificacionEntity);
    const numero = entrada.numero.trim();
    const existente = await repository.findOne({
      where: {
        beneficiariaId: entrada.beneficiariaId,
        tipoDocumento: entrada.tipoDocumento,
        ...(entrada.tipoDocumento !== "DPI_CUI" && { numero }),
      },
    });
    // Registrar de nuevo un documento conocido no debe alterar su historial.
    if (existente) {
      if (entrada.tipoDocumento === "DPI_CUI" && existente.numero !== numero)
        throw this.dpiDuplicado();
      return existente;
    }
    return repository
      .save(
        repository.create({
          ...entrada,
          numero,
          paisEmisorId: entrada.paisEmisorId ?? null,
          otroTipoDocumento: entrada.otroTipoDocumento ?? null,
        }),
      )
      .catch((error: unknown) => {
        // El índice resuelve también las altas concurrentes; la transacción externa revierte.
        if (
          error instanceof QueryFailedError &&
          (error.driverError as { code?: string; constraint?: string }).code ===
            "23505" &&
          (error.driverError as { constraint?: string }).constraint ===
            "ux_documento_dpi_beneficiaria"
        )
          throw this.dpiDuplicado();
        throw error;
      });
  }

  private dpiDuplicado() {
    return new ErrorPublicoException(
      409,
      "REGISTRO_DUPLICADO",
      "La beneficiaria ya tiene un DPI/CUI registrado. Corrige el documento existente.",
    );
  }
}
