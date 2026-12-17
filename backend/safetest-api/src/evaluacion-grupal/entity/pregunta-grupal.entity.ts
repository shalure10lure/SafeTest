import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';

import { EvaluacionGrupal, type ModoRespuesta } from './evaluacion-grupal.entity';

/** Pregunta abierta propia de la evaluación grupal (no sale del banco). */
@Entity('pregunta_grupal')
export class PreguntaGrupal {
  @PrimaryGeneratedColumn({ name: 'pregunta_grupal_id' })
  pregunta_grupal_id: number;

  @Column({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  @Column({ type: 'text' })
  enunciado: string;

  @Column({ type: 'numeric', precision: 6, scale: 2, default: 1 })
  puntaje: string;

  @Column({ type: 'int', default: 1 })
  orden: number;

  /** colaborativa: una respuesta del equipo. individual: cada integrante responde. */
  @Column({ name: 'modo_respuesta', type: 'varchar', length: 12, default: 'colaborativa' })
  modo_respuesta: ModoRespuesta;

  @ManyToOne(() => EvaluacionGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluacion_grupal_id' })
  evaluacion: Relation<EvaluacionGrupal>;
}
