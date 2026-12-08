import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

/** Mapeo de la estructura propuesta; no registra ni sincroniza tablas automáticamente. */
@Entity({ schema: "new_horizons", name: "usuario_rol_asignacion" })
export class UsuarioRolAsignacion {
  @PrimaryGeneratedColumn({ type: "bigint" }) id!: string;
  @Column({ type: "bigint" }) usuario_id!: string;
  @Column({ type: "bigint" }) rol_id!: string;
  @Column({ type: "bigint", nullable: true }) area_id!: string | null;
  @Column({ type: "boolean", default: false }) es_principal!: boolean;
  @Column({ type: "timestamptz" }) vigente_desde!: Date;
  @Column({ type: "timestamptz", nullable: true }) vigente_hasta!: Date | null;
  @Column({ type: "bigint" }) asignado_por!: string;
  @Column({ type: "text" }) motivo!: string;
  @Column({ type: "timestamptz", nullable: true }) revocado_en!: Date | null;
  @Column({ type: "bigint", nullable: true }) revocado_por!: string | null;
  @Column({ type: "text", nullable: true }) motivo_revocacion!: string | null;
  @Column({ type: "timestamptz" }) creado_en!: Date;
}
