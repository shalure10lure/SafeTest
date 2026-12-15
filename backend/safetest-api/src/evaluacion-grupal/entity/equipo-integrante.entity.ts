import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';

import { Estudiante } from '../../estudiante/entity/estudiante.entity';
import { EquipoGrupal } from './equipo-grupal.entity';

/**
 * Un estudiante pertenece a un solo equipo por evaluación: la restricción
 * UNIQUE (evaluacion_grupal_id, estudiante_id) lo garantiza en la base.
 */
@Entity('equipo_integrante')
export class EquipoIntegrante {
  @PrimaryColumn({ name: 'equipo_grupal_id', type: 'int' })
  equipo_grupal_id: number;

  @PrimaryColumn({ name: 'estudiante_id', type: 'int' })
  estudiante_id: number;

  @Column({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  /** Entrega individual: bloquea sus respuestas individuales y sus valoraciones. */
  @Column({ name: 'entregado_en', type: 'timestamptz', nullable: true })
  entregado_en: Date | null;

  @ManyToOne(() => EquipoGrupal, (equipo) => equipo.integrantes, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'equipo_grupal_id' })
  equipo: Relation<EquipoGrupal>;

  @ManyToOne(() => Estudiante, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'estudiante_id' })
  estudiante: Relation<Estudiante>;
}
