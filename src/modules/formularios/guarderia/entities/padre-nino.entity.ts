import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

export type TipoVinculoPadre = "BIOLOGICO" | "LEGAL";

/** Identidad declarada por niño; independiente de agresores y permisos de traslado. */
@Entity({ schema: "new_horizons", name: "padre_nino" })
export class PadreNinoEntity {
  @PrimaryGeneratedColumn("identity", {
    type: "bigint",
    generatedIdentity: "ALWAYS",
  })
  id!: string;
  @Column({ name: "nino_id", type: "bigint" }) ninoId!: string;
  @Column({ name: "persona_id", type: "bigint" }) personaId!: string;
  @Column({ name: "tipo_vinculo", type: "text" })
  tipoVinculo!: TipoVinculoPadre;
  @Column({
    name: "creado_en",
    type: "timestamptz",
    default: () => "clock_timestamp()",
  })
  creadoEn!: Date;
  @Column({
    name: "actualizado_en",
    type: "timestamptz",
    default: () => "clock_timestamp()",
  })
  actualizadoEn!: Date;
  // El trigger compartido prepara la versión; no usar @VersionColumn para duplicarla.
  @Column({ type: "integer", default: 1 }) version!: number;
}

/** Identidad compartida por los roles de padre y persona agresora. */
@Entity({ schema: "new_horizons", name: "persona_relacionada" })
export class PersonaRelacionadaEntity {
  @PrimaryGeneratedColumn("identity", {
    type: "bigint",
    generatedIdentity: "ALWAYS",
  })
  id!: string;
  @Column({ type: "text" }) nombre!: string;
  @Column({ type: "text", nullable: true }) cui!: string | null;
  @Column({
    name: "tipo_documento",
    type: "varchar",
    length: 20,
    nullable: true,
  })
  tipoDocumento!: "DPI_CUI" | "PASAPORTE" | "OTRO" | null;
  @Column({
    name: "otro_tipo_documento",
    type: "varchar",
    length: 100,
    nullable: true,
  })
  otroTipoDocumento!: string | null;
  @Column({ type: "text", nullable: true }) telefono!: string | null;
  @Column({ type: "text", nullable: true }) direccion!: string | null;
  @Column({ name: "creado_en", type: "timestamptz" }) creadoEn!: Date;
  @Column({ name: "actualizado_en", type: "timestamptz" }) actualizadoEn!: Date;
  @Column({ type: "integer", default: 1 }) version!: number;
}
