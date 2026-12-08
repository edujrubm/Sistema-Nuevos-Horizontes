import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "new_horizons", name: "ficha_atencion" })
export class FichaInicialEntity {
  @PrimaryGeneratedColumn({ name: "id_ficha_atencion", type: "bigint" })
  id!: string;
  @Column({ type: "varchar" }) tipo!: "INICIAL" | "SEGUIMIENTO";
  @Column({ name: "creado_por_usuario_id", type: "bigint", nullable: true }) creadoPorUsuarioId!: string | null;
  @Column({ name: "expediente_id", type: "bigint" }) expedienteId!: string;
  @Column({ name: "correlativo", type: "varchar", nullable: true })
  correlativo!: string | null;
  @Column({ type: "varchar", nullable: true }) lugar!: string | null;
  @Column({ type: "timestamptz", nullable: true }) fecha!: Date | null;
  @Column({ type: "varchar" }) estado!:
    "BORRADOR" | "CONFIRMADA" | "DESCARTADA";
  @Column({ name: "confirmada_en", type: "timestamptz", nullable: true })
  confirmadaEn!: Date | null;
  @Column({ type: "integer" }) version!: number;
  @Column({ name: "creado_en", type: "timestamptz" }) creadoEn!: Date;
  @Column({ name: "actualizado_en", type: "timestamptz" }) actualizadoEn!: Date;
  @Column({ name: "firmado_por_usuario_id", type: "bigint", nullable: true })
  firmadoPorUsuarioId!: string | null;
  @Column({ name: "firmado_en", type: "timestamptz", nullable: true })
  firmadoEn!: Date | null;
}
