import { Injectable, Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { EntityManager } from "typeorm";
import { AreaFormularioEntity, ProfesionalFormularioEntity } from "../../formularios/shared/entities/formulario-catalogos.entity";
import { EntradaEvolutivaLectura } from "./entrada-evolutiva-lectura.entity";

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
  /** Consulta la bitácora de Social por expediente dentro de la transacción de su llamador. */
  recientesSocial(manager: EntityManager, expedienteId: string): Promise<EntradaReciente[]> {
    return manager.getRepository(EntradaEvolutivaLectura)
      .createQueryBuilder("entrada")
      .innerJoin(AreaFormularioEntity, "area", "area.id = entrada.areaId")
      .innerJoin(ProfesionalFormularioEntity, "profesional", "profesional.id = entrada.profesionalId")
      .select("entrada.id", "id")
      .addSelect("entrada.accion", "accion")
      .addSelect("entrada.contenido", "contenido")
      .addSelect("entrada.fechaAtencion", "fechaAtencion")
      .addSelect("entrada.planSeguimiento", "planSeguimiento")
      .addSelect("entrada.resultado", "resultado")
      .addSelect("entrada.profesionalId", "profesionalId")
      .addSelect("profesional.nombre", "profesionalNombre")
      .where("entrada.expedienteId = :expedienteId", { expedienteId })
      .andWhere("lower(btrim(area.nombre)) = lower(:areaSocial)", {
        areaSocial: "Trabajo Social",
      })
      .orderBy("entrada.fechaAtencion", "DESC")
      .addOrderBy("entrada.id", "DESC")
      .limit(5)
      .getRawMany<EntradaReciente>();
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([
    EntradaEvolutivaLectura, AreaFormularioEntity, ProfesionalFormularioEntity,
  ])],
  providers: [EvolucionLecturaService],
  exports: [EvolucionLecturaService],
})
export class EvolucionLecturaModule {}
