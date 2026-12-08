import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "new_horizons", name: "ficha_atencion_seccion" })
export class FichaSeccionEntity {
  @PrimaryGeneratedColumn({ type: "bigint" }) id!: string;
  @Column({ name: "ficha_atencion_id", type: "bigint" }) fichaInicialId!: string;
  @Column({ type: "varchar" }) seccion!: string;
  @Column({ type: "jsonb" }) contenido!: Record<string, unknown>;
  @Column({ type: "integer" }) version!: number;
  @Column({ name: "actualizado_en", type: "timestamptz" }) actualizadoEn!: Date;
}
