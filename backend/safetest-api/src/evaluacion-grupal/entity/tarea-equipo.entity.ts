import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';

import { Estudiante } from '../../estudiante/entity/estudiante.entity';
import { EquipoGrupal } from './equipo-grupal.entity';

export const ESTADOS_TAREA = ['pendiente', 'en_proceso', 'completada'] as const;
export type EstadoTarea = (typeof ESTADOS_TAREA)[number];

@Entity('tarea_equipo')
export class TareaEquipo {
  @PrimaryGeneratedColumn({ name: 'tarea_equipo_id' })
  tarea_equipo_id: number;

  @Column({ name: 'equipo_grupal_id', type: 'int' })
  equipo_grupal_id: number;

  @Column({ type: 'varchar', length: 200 })
  titulo: string;

  /** Detalle de la tarea, separado del título. */
  @Column({ type: 'text', nullable: true })
  descripcion: string | null;

  @Column({ type: 'varchar', length: 12, default: 'pendiente' })
  estado: EstadoTarea;

  @Column({ name: 'asignada_a_id', type: 'int', nullable: true })
  asignada_a_id: number | null;

  @Column({ name: 'creada_por_id', type: 'int', nullable: true })
  creada_por_id: number | null;

  @Column({ name: 'creada_en', type: 'timestamptz', default: () => 'now()' })
  creada_en: Date;

  @Column({ name: 'actualizada_en', type: 'timestamptz', default: () => 'now()' })
  actualizada_en: Date;

  @ManyToOne(() => EquipoGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'equipo_grupal_id' })
  equipo: Relation<EquipoGrupal>;

  @ManyToOne(() => Estudiante, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'asignada_a_id' })
  asignada_a: Relation<Estudiante | null>;
}
