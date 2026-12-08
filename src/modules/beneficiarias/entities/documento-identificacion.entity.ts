import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

/** Documentos vigentes del perfil; la atención conserva su propia fotografía. */
@Entity({
  schema: "new_horizons",
  name: "documento_identificacion_beneficiaria",
})
export class DocumentoIdentificacionEntity {
  @PrimaryGeneratedColumn({ type: "bigint" }) id!: string;
  @Column({ name: "beneficiaria_id", type: "bigint" }) beneficiariaId!: string;
  @Column({ name: "tipo_documento", type: "varchar" }) tipoDocumento!:
    "DPI_CUI" | "PASAPORTE" | "OTRO";
  @Column({ type: "text" }) numero!: string;
  @Column({ name: "otro_tipo_documento", type: "text", nullable: true })
  otroTipoDocumento!: string | null;
  @Column({ name: "pais_emisor_id", type: "bigint", nullable: true })
  paisEmisorId!: string | null;
  @Column({ type: "integer" }) version!: number;
  @Column({ name: "creado_en", type: "timestamptz" }) creadoEn!: Date;
  @Column({ name: "actualizado_en", type: "timestamptz" }) actualizadoEn!: Date;
}
