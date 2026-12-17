import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';

import { Estudiante } from '../../estudiante/entity/estudiante.entity';
import { EquipoGrupal } from './equipo-grupal.entity';

export type TipoActividad =
  | 'tarea_creada'
  | 'tarea_actualizada'
  | 'respuesta_guardada'
  | 'entrega_subida'
  | 'valoracion_enviada'
  | 'entrega_final'
  | 'entrega_reabierta';

/**
 * Bitácora del equipo. Es evidencia para el docente, nunca una nota: más
 * acciones no significa mejor trabajo.
 */
@Entity('actividad_equipo')
export class ActividadEquipo {
  @PrimaryGeneratedColumn({ name: 'actividad_equipo_id' })
  actividad_equipo_id: number;

  @Column({ name: 'equipo_grupal_id', type: 'int' })
  equipo_grupal_id: number;

  @Column({ name: 'estudiante_id', type: 'int', nullable: true })
  estudiante_id: number | null;

  @Column({ type: 'varchar', length: 30 })
  tipo: TipoActividad;

  @Column({ type: 'varchar', length: 300 })
  detalle: string;

  @Column({ name: 'creada_en', type: 'timestamptz', default: () => 'now()' })
  creada_en: Date;

  @ManyToOne(() => EquipoGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'equipo_grupal_id' })
  equipo: Relation<EquipoGrupal>;

  @ManyToOne(() => Estudiante, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'estudiante_id' })
  estudiante: Relation<Estudiante | null>;
}
