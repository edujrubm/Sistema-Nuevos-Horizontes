import { Injectable, Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { EntityManager } from "typeorm";
import { ProfesionalFormularioEntity } from "../../formularios/shared/entities/formulario-catalogos.entity";
import { TipoFormularioEntity } from "../../formularios/shared/entities/tipo-formulario.entity";
import { EntradaEvolutivaEntity } from "../entities/entrada-evolutiva.entity";

export interface EntradaReciente {
  id: string;
  accion: string;
  contenido: string;
  fechaAtencion: Date;
  planSeguimiento: string | null;
  resultado: string | null;
  profesionalId: string;
  profesionalNombre: string;
}

@Injectable()
export class EvolucionLecturaService {
  /** Consulta acotada del resumen Social usando la instantánea de su llamador. */
  recientesSocial(
    manager: EntityManager,
    expedienteId: string,
  ): Promise<EntradaReciente[]> {
    return manager
      .getRepository(EntradaEvolutivaEntity)
      .createQueryBuilder("entrada")
      .innerJoin(TipoFormularioEntity, "tipo", "tipo.codigo = :tipo", {
        tipo: "SOCIAL",
      })
      .innerJoin(
        ProfesionalFormularioEntity,
        "profesional",
        "profesional.id = entrada.profesionalId",
      )
      .select("entrada.id", "id")
      .addSelect("entrada.accion", "accion")
      .addSelect("entrada.contenido", "contenido")
      .addSelect("entrada.fechaAtencion", "fechaAtencion")
      .addSelect("entrada.planSeguimiento", "planSeguimiento")
      .addSelect("entrada.resultado", "resultado")
      .addSelect("entrada.profesionalId", "profesionalId")
      .addSelect("profesional.nombre", "profesionalNombre")
      .where("entrada.expedienteId = :expedienteId", { expedienteId })
      .andWhere("entrada.areaId = tipo.areaId")
      .orderBy("entrada.fechaAtencion", "DESC")
      .addOrderBy("entrada.id", "DESC")
      .limit(5)
      .getRawMany<EntradaReciente>();
  }
}

@Module({
  imports: [
    TypeOrmModule.forFeature([
      EntradaEvolutivaEntity,
      TipoFormularioEntity,
      ProfesionalFormularioEntity,
    ]),
  ],
  providers: [EvolucionLecturaService],
  exports: [EvolucionLecturaService],
})
export class EvolucionLecturaModule {}
