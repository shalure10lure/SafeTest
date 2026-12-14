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

  @ManyToOne(() => EvaluacionGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluacion_grupal_id' })
  evaluacion: Relation<EvaluacionGrupal>;

  @OneToMany(() => EquipoIntegrante, (integrante) => integrante.equipo)
  integrantes: EquipoIntegrante[];
}
