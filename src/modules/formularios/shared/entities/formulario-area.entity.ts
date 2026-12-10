import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { TipoFormularioEntity } from "./tipo-formulario.entity";

/** Cabecera compartida existente: mapeo de lectura, sin cambios de esquema. */
@Entity({ schema: "new_horizons", name: "formulario_area" })
export class FormularioAreaEntity {
  @PrimaryGeneratedColumn("identity", {
    type: "bigint",
    generatedIdentity: "ALWAYS",
  })
  id!: string;
  @Column({ name: "expediente_id", type: "bigint" }) expedienteId!: string;
  @Column({ name: "nino_id", type: "bigint", nullable: true }) ninoId!:
    string | null;
  @Column({ type: "text" }) tipo!: string;
  @ManyToOne(() => TipoFormularioEntity, { nullable: false })
  @JoinColumn({ name: "tipo", referencedColumnName: "codigo" })
  tipoFormulario!: TipoFormularioEntity;
  @Column({ name: "estado_codigo", type: "text" }) estadoCodigo!: string;
  @Column({ name: "fecha_atencion", type: "timestamptz" }) fechaAtencion!: Date;
  @Column({ name: "profesional_id", type: "bigint" }) profesionalId!: string;
  @Column({ name: "capturado_por", type: "bigint" }) capturadoPor!: string;
  @Column({ name: "creado_en", type: "timestamptz" }) creadoEn!: Date;
  @Column({ name: "actualizado_en", type: "timestamptz" }) actualizadoEn!: Date;
  @Column({ type: "integer" }) version!: number;
  @Column({ name: "motivo_cambio", type: "text", nullable: true })
  motivoCambio!: string | null;
  @Column({ name: "nombre_atencion", type: "text", nullable: true })
  nombreAtencion!: string | null;
  @Column({ name: "documento_identificacion_atencion", type: "text", nullable: true })
  documentoIdentificacionAtencion!: string | null;
  @Column({ name: "fecha_nacimiento_atencion", type: "date", nullable: true })
  fechaNacimientoAtencion!: string | null;
  @Column({ name: "tipo_documento_atencion", type: "varchar", length: 20, nullable: true })
  tipoDocumentoAtencion!: string | null;
  @Column({ name: "firmado_por_usuario_id", type: "bigint", nullable: true })
  firmadoPorUsuarioId!: string | null;
  @Column({ name: "firmado_en", type: "timestamptz", nullable: true })
  firmadoEn!: Date | null;
}
