import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';

import { EvaluacionGrupal } from './evaluacion-grupal.entity';

/** Registro de cada corrección excepcional que el docente hizo en una evaluación ya publicada. */
@Entity('correccion_evaluacion_grupal')
export class CorreccionEvaluacionGrupal {
  @PrimaryGeneratedColumn({ name: 'correccion_id' })
  correccion_id: number;

  @Column({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  @Column({ name: 'docente_id', type: 'int' })
  docente_id: number;

  @Column({ type: 'varchar', length: 400 })
  motivo: string;

  /** Qué se cambió, en frases cortas (lo mismo que ven los estudiantes). */
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  cambios: string[];

  @Column({ name: 'creado_en', type: 'timestamptz', default: () => 'now()' })
  creado_en: Date;

  @ManyToOne(() => EvaluacionGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluacion_grupal_id' })
  evaluacion: Relation<EvaluacionGrupal>;
}
