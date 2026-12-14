import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';

import { Estudiante } from '../../estudiante/entity/estudiante.entity';
import { EquipoGrupal } from './equipo-grupal.entity';
import { EvaluacionGrupal } from './evaluacion-grupal.entity';

/** Entrega oficial del equipo: una sola por equipo y evaluación. */
@Entity('entrega_grupal')
export class EntregaGrupal {
  @PrimaryGeneratedColumn({ name: 'entrega_grupal_id' })
  entrega_grupal_id: number;

  @Column({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  @Column({ name: 'equipo_grupal_id', type: 'int' })
  equipo_grupal_id: number;

  @Column({ name: 'nombre_archivo', type: 'varchar', length: 180 })
  nombre_archivo: string;

  /** Clave interna del almacén; nunca se expone al cliente. */
  @Column({ name: 'clave_archivo', type: 'varchar', length: 255 })
  clave_archivo: string;

  @Column({ type: 'varchar', length: 100 })
  mime: string;

  @Column({ name: 'tamano_bytes', type: 'int' })
  tamano_bytes: number;

  @Column({ name: 'texto_extraido', type: 'text', nullable: true })
  texto_extraido: string | null;

  @Column({ name: 'entregado_por_id', type: 'int', nullable: true })
  entregado_por_id: number | null;

  @Column({ name: 'entregado_en', type: 'timestamptz', default: () => 'now()' })
  entregado_en: Date;

  /** Sube cada vez que el equipo reemplaza el archivo antes de la fecha límite. */
  @Column({ type: 'int', default: 1 })
  version: number;

  @ManyToOne(() => EvaluacionGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluacion_grupal_id' })
  evaluacion: Relation<EvaluacionGrupal>;

  @ManyToOne(() => EquipoGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'equipo_grupal_id' })
  equipo: Relation<EquipoGrupal>;

  @ManyToOne(() => Estudiante, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'entregado_por_id' })
  entregado_por: Relation<Estudiante | null>;
}
