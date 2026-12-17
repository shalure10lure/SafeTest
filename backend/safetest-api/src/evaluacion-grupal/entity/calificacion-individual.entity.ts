import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';

import { Estudiante } from '../../estudiante/entity/estudiante.entity';
import { EvaluacionGrupal } from './evaluacion-grupal.entity';

export interface PropuestaIndividual {
  nota: number | null;
  observaciones: string;
}

@Entity('calificacion_individual')
export class CalificacionIndividual {
  @PrimaryColumn({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  @PrimaryColumn({ name: 'estudiante_id', type: 'int' })
  estudiante_id: number;

  @Column({ name: 'nota_individual', type: 'numeric', precision: 5, scale: 2, nullable: true })
  nota_individual: string | null;

  @Column({ type: 'text', nullable: true })
  observaciones: string | null;

  @Column({ name: 'calificada_en', type: 'timestamptz', nullable: true })
  calificada_en: Date | null;

  /** Propuesta de la IA: nunca es la nota oficial. */
  @Column({ name: 'ia_propuesta', type: 'jsonb', nullable: true })
  ia_propuesta: PropuestaIndividual | null;

  @ManyToOne(() => EvaluacionGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluacion_grupal_id' })
  evaluacion: Relation<EvaluacionGrupal>;

  @ManyToOne(() => Estudiante, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'estudiante_id' })
  estudiante: Relation<Estudiante>;
}
