import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';

import { EvaluacionGrupal } from './evaluacion-grupal.entity';

/** Cambio que el docente hizo en una evaluación ya publicada y que ven los estudiantes. */
@Entity('aviso_evaluacion_grupal')
export class AvisoEvaluacionGrupal {
  @PrimaryGeneratedColumn({ name: 'aviso_id' })
  aviso_id: number;

  @Column({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  @Column({ type: 'varchar', length: 600 })
  mensaje: string;

  @Column({ name: 'creado_en', type: 'timestamptz', default: () => 'now()' })
  creado_en: Date;

  @ManyToOne(() => EvaluacionGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluacion_grupal_id' })
  evaluacion: Relation<EvaluacionGrupal>;
}
