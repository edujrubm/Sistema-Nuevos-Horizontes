import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

/** Categoría declarada de una residencia; su baja conserva la historia. */
@Entity({ schema: "new_horizons", name: "area_residencial_categoria" })
export class CategoriaResidencialEntity {
  @PrimaryGeneratedColumn({ type: "bigint" }) id!: string;
  @Column({ name: "residencia_id", type: "bigint" }) residenciaId!: string;
  @Column({ name: "categoria_codigo", type: "varchar" }) codigo!: string;
  @Column({ type: "text" }) detalle!: string;
  @Column({ type: "boolean" }) activo!: boolean;
  @Column({ type: "integer" }) version!: number;
}
