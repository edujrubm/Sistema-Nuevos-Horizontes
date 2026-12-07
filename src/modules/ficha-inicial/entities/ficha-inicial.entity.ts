import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity({ schema: "new_horizons", name: "ficha_atencion" })
export class FichaInicialEntity {
  @PrimaryGeneratedColumn({ name: "id_ficha_atencion", type: "bigint" })
  id!: string;
  @Column({ name: "expediente_id", type: "bigint" }) expedienteId!: string;
  @Column({ name: "correlativo", type: "varchar", nullable: true })
  correlativo!: string | null;
  @Column({ type: "varchar", default: "INICIAL", select: false })
  tipo!: "INICIAL" | "SEGUIMIENTO";
  @Column({ type: "varchar", nullable: true }) lugar!: string | null;
  @Column({ type: "timestamptz", nullable: true }) fecha!: Date | null;
  @Column({ type: "varchar" }) estado!:
    "BORRADOR" | "CONFIRMADA" | "DESCARTADA";
  @Column({ name: "confirmada_en", type: "timestamptz", nullable: true })
  confirmadaEn!: Date | null;
  @Column({ name: "consideracion_edad", type: "varchar", nullable: true })
  consideracionEdad!: "MENOR" | "MAYOR" | null;
  @Column({ type: "integer" }) version!: number;
  @Column({ name: "creado_en", type: "timestamptz" }) creadoEn!: Date;
  @Column({ name: "actualizado_en", type: "timestamptz" }) actualizadoEn!: Date;
  @Column({ name: "creado_por_usuario_id", type: "bigint", nullable: true })
  creadoPorUsuarioId!: string | null;
  @Column({ name: "origen_registro", type: "varchar", default: "NUEVO" })
  origenRegistro!: "NUEVO" | "MIGRADO";
  @Column({ name: "sistema_origen", type: "text", nullable: true })
  sistemaOrigen!: string | null;
  @Column({ name: "referencia_origen", type: "text", nullable: true })
  referenciaOrigen!: string | null;
  @Column({ name: "migrado_por_usuario_id", type: "bigint", nullable: true })
  migradoPorUsuarioId!: string | null;
  @Column({ name: "migrado_en", type: "timestamptz", nullable: true })
  migradoEn!: Date | null;
}
