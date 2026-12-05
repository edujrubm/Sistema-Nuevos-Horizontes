import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

/** Catálogo confirmado de clasificaciones para la hoja evolutiva. */
@Entity({ schema: "new_horizons", name: "tipo_accion_evolutiva" })
export class TipoAccionEvolutivaEntity {
  @PrimaryGeneratedColumn("identity", {
    name: "tipo_accion_evolutiva_id",
    type: "bigint",
    generatedIdentity: "ALWAYS",
  })
  id!: string;

  @Column({ type: "varchar", length: 60, unique: true }) codigo!: string;
  @Column({ type: "varchar", length: 150, unique: true }) nombre!: string;
  @Column({ type: "boolean", default: true }) activo!: boolean;
  @Column({ type: "smallint" }) orden!: number;
}
