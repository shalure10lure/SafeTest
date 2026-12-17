import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';

import { Estudiante } from '../../estudiante/entity/estudiante.entity';
import { EquipoGrupal } from './equipo-grupal.entity';
import { PreguntaGrupal } from './pregunta-grupal.entity';

/**
 * Respuesta a una pregunta.
 *  - modo colaborativo: estudiante_id es NULL y la respuesta es del equipo.
 *  - modo individual:   estudiante_id identifica a quien respondió.
 * `version` evita que dos integrantes se pisen sin darse cuenta.
 */
@Entity('respuesta_grupal')
export class RespuestaGrupal {
  @PrimaryGeneratedColumn({ name: 'respuesta_grupal_id' })
  respuesta_grupal_id: number;

  @Column({ name: 'pregunta_grupal_id', type: 'int' })
  pregunta_grupal_id: number;

  @Column({ name: 'equipo_grupal_id', type: 'int' })
  equipo_grupal_id: number;

  @Column({ name: 'estudiante_id', type: 'int', nullable: true })
  estudiante_id: number | null;

  @Column({ type: 'text', default: '' })
  texto: string;

  @Column({ type: 'int', default: 1 })
  version: number;

  @Column({ name: 'actualizado_por_id', type: 'int', nullable: true })
  actualizado_por_id: number | null;

  @Column({ name: 'actualizado_en', type: 'timestamptz', default: () => 'now()' })
  actualizado_en: Date;

  @Column({ type: 'numeric', precision: 6, scale: 2, nullable: true })
  puntaje: string | null;

  @Column({ type: 'text', nullable: true })
  retroalimentacion: string | null;

  @ManyToOne(() => PreguntaGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pregunta_grupal_id' })
  pregunta: Relation<PreguntaGrupal>;

  @ManyToOne(() => EquipoGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'equipo_grupal_id' })
  equipo: Relation<EquipoGrupal>;

  @ManyToOne(() => Estudiante, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'estudiante_id' })
  estudiante: Relation<Estudiante | null>;
}
