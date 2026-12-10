import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
  schema: 'new_horizons',
  name: 'movimiento_albergue',
})
export class MovimientoAlbergue {
  @PrimaryGeneratedColumn('identity', {
    name: 'movimiento_albergue_id',
    type: 'bigint',
  })
  id!: string;

  @Column({
    name: 'salida',
    type: 'timestamptz',
  })
  salida!: Date;

  @Column({
    name: 'entrada',
    type: 'timestamptz',
    nullable: true,
  })
  entrada!: Date | null;

  @Column({ name: 'usuario_asignado_id', type: 'bigint', nullable: true })
  usuarioAsignadoId!: string | null;

  @Column({ name: 'persona_externa_nombre', type: 'text', nullable: true })
  personaExternaNombre!: string | null;

  @Column({
    name: 'destino',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  destino!: string | null;

  @Column({
    name: 'activo_albergue_id',
    type: 'bigint',
  })
  activoAlbergueId!: string;
}
