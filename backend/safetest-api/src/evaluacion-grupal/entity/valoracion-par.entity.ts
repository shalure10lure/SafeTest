import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';

import { Estudiante } from '../../estudiante/entity/estudiante.entity';
import { EvaluacionGrupal } from './evaluacion-grupal.entity';

/**
 * Valoración del aporte de un integrante (1 a 5).
 * Si evaluador_id = evaluado_id es una autoevaluación. Los comentarios solo
 * los lee el docente.
 */
@Entity('valoracion_par')
export class ValoracionPar {
  @PrimaryColumn({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  @PrimaryColumn({ name: 'evaluador_id', type: 'int' })
  evaluador_id: number;

  @PrimaryColumn({ name: 'evaluado_id', type: 'int' })
  evaluado_id: number;

  @Column({ type: 'smallint' })
  puntaje: number;

  @Column({ type: 'varchar', length: 500, nullable: true })
  comentario: string | null;

  @Column({ name: 'actualizada_en', type: 'timestamptz', default: () => 'now()' })
  actualizada_en: Date;

  @ManyToOne(() => EvaluacionGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluacion_grupal_id' })
  evaluacion: Relation<EvaluacionGrupal>;

  @ManyToOne(() => Estudiante, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluador_id' })
  evaluador: Relation<Estudiante>;

  @ManyToOne(() => Estudiante, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluado_id' })
  evaluado: Relation<Estudiante>;
}
