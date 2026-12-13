import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';

import { Tema } from '../../tema/entity/tema.entity';
import { Inciso } from '../../inciso/entity/inciso.entity';
import { PreguntaRecurso } from '../../preguntarecurso/entity/preguntarecurso.entity';
import { PreguntaCompetencia } from '../../preguntacompetencia/entity/preguntacompetencia.entity';
import { ExamenPregunta } from '../../examenpregunta/entity/examenpregunta.entity';
import { ParaleloPregunta } from '../../paralelopregunta/entity/paralelopregunta.entity';
import { AsignacionPregunta } from '../../asignacionpregunta/entity/asignacionpregunta.entity';

@Index('UQ_pregunta_pregunta_tema', ['pregunta_id', 'tema_id'], {
  unique: true,
})
@Entity('pregunta')
export class Pregunta {
  @PrimaryGeneratedColumn({ name: 'pregunta_id' })
  pregunta_id: number;

  @Column({ type: 'text' })
  enunciado: string;

  @Column({ type: 'text', nullable: true })
  explicacion: string | null;

  @Column({ name: 'tema_id', type: 'int' })
  tema_id: number;

  // ---------- NUEVO ----------
  // 'facil' | 'media' | 'dificil'
  @Column({ type: 'varchar', length: 10, nullable: true })
  dificultad: string | null;

  // 'manual' | 'ia'
  @Column({ type: 'varchar', length: 10, default: 'manual' })
  origen: string;

  // El estudiante debe adjuntar foto de su procedimiento (cálculo, física…).
  @Column({ name: 'requiere_procedimiento', type: 'boolean', default: false })
  requiere_procedimiento: boolean;

  // Baja lógica: no borrar físicamente preguntas usadas en exámenes.
  @Column({ type: 'boolean', default: true })
  activo: boolean;

  // Fecha de creación; se usa para ordenar y mostrar el banco.
  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creado_en: Date;
  // ---------- FIN NUEVO ----------

  @ManyToOne(() => Tema, (tema) => tema.preguntas, {
    nullable: false,
  })
  @JoinColumn({ name: 'tema_id' })
  tema: Relation<Tema>;

  @OneToMany(() => Inciso, (inciso) => inciso.pregunta)
  incisos: Inciso[];

  @OneToMany(
    () => PreguntaRecurso,
    (preguntaRecurso) => preguntaRecurso.pregunta,
  )
  recursos: PreguntaRecurso[];

  @OneToMany(
    () => PreguntaCompetencia,
    (preguntaCompetencia) => preguntaCompetencia.pregunta,
  )
  competencias: PreguntaCompetencia[];

  @OneToMany(
    () => ExamenPregunta,
    (examenPregunta) => examenPregunta.pregunta,
  )
  examenes: ExamenPregunta[];

  @OneToMany(
    () => ParaleloPregunta,
    (paraleloPregunta) => paraleloPregunta.pregunta,
  )
  paralelos: ParaleloPregunta[];

  @OneToMany(
    () => AsignacionPregunta,
    (asignacion) => asignacion.pregunta,
  )
  asignaciones: AsignacionPregunta[];
}


