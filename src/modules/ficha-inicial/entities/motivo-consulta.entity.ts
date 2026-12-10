import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "new_horizons", name: "motivo_consulta" })
export class MotivoConsultaEntity {
  @PrimaryGeneratedColumn({ name: "motivo_consulta_id", type: "bigint" })
  id!: string;
  @Column({ type: "varchar" }) nombre!: string;
  @Column({ type: "boolean" }) activo!: boolean;
}
