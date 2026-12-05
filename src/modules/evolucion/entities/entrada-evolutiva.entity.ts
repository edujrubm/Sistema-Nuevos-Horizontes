import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

/** Entrada persistente de la bitácora por expediente y área. */
@Entity({ schema: "new_horizons", name: "entrada_evolutiva" })
export class EntradaEvolutivaEntity {
  @PrimaryGeneratedColumn("identity", {
    type: "bigint",
    generatedIdentity: "ALWAYS",
  })
  id!: string;

  @Column({ name: "expediente_id", type: "bigint" }) expedienteId!: string;
  @Column({ name: "area_id", type: "bigint" }) areaId!: string;
  @Column({ name: "nino_id", type: "bigint", nullable: true }) ninoId!:
    | string
    | null;
  @Column({ name: "tipo_accion_evolutiva_id", type: "bigint" })
  tipoAccionEvolutivaId!: string;
  @Column({ type: "text" }) accion!: string;
  @Column({ type: "text" }) contenido!: string;
  @Column({ name: "plan_seguimiento", type: "text", nullable: true })
  planSeguimiento!: string | null;
  @Column({ type: "text", nullable: true }) resultado!: string | null;
  @Column({ name: "fecha_atencion", type: "timestamptz" }) fechaAtencion!: Date;
  @Column({ name: "profesional_id", type: "bigint" }) profesionalId!: string;
  @Column({ name: "capturado_por", type: "bigint" }) capturadoPor!: string;
  @Column({ type: "integer" }) version!: number;
  @Column({ name: "motivo_cambio", type: "text", nullable: true })
  motivoCambio!: string | null;
  @Column({ name: "registrado_en", type: "timestamptz" }) registradoEn!: Date;
  @Column({ name: "actualizado_en", type: "timestamptz" }) actualizadoEn!: Date;
}
