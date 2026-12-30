import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "new_horizons", name: "ficha_atencion_motivo_consulta" })
export class MotivoConsultaFichaEntity {
  @PrimaryGeneratedColumn({ type: "bigint" }) id!: string;
  @Column({ name: "ficha_atencion_id", type: "bigint" }) fichaId!: string;
  @Column({ name: "motivo_consulta_id", type: "bigint" }) motivoId!: string;
  @Column({ name: "otro_motivo", type: "text", nullable: true }) otroMotivo!: string | null;
  @Column({ type: "boolean" }) activo!: boolean;
}
