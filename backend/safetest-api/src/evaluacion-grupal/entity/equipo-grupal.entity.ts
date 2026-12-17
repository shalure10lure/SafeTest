import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';

import { EvaluacionGrupal } from './evaluacion-grupal.entity';
import { EquipoIntegrante } from './equipo-integrante.entity';

@Entity('equipo_grupal')
export class EquipoGrupal {
  @PrimaryGeneratedColumn({ name: 'equipo_grupal_id' })
  equipo_grupal_id: number;

  @Column({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  @Column({ type: 'varchar', length: 100 })
  nombre: string;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creado_en: Date;

  /**
   * Entrega final del equipo. Con valor, el trabajo queda bloqueado: no se
   * editan tareas, respuestas ni documento hasta que el docente la reabra.
   */
  @Column({ name: 'entregado_en', type: 'timestamptz', nullable: true })
  entregado_en: Date | null;

  @Column({ name: 'entregado_por_id', type: 'int', nullable: true })
  entregado_por_id: number | null;

  @ManyToOne(() => EvaluacionGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluacion_grupal_id' })
  evaluacion: Relation<EvaluacionGrupal>;

  @OneToMany(() => EquipoIntegrante, (integrante) => integrante.equipo)
  integrantes: EquipoIntegrante[];
}
