import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';

import { Examen } from '../../examen/entity/examen.entity';
import { Tema } from '../../tema/entity/tema.entity';

@Check(
  'CHK_examen_tema_puntaje_por_pregunta',
  '"puntaje_por_pregunta" IS NULL OR "puntaje_por_pregunta" > 0',
)
@Check(
  'CHK_examen_tema_dificultad',
  `"dificultad" IS NULL OR "dificultad" IN ('facil', 'media', 'dificil')`,
)
@Entity('examen_tema')
export class ExamenTema {
  @PrimaryColumn({ name: 'examen_id', type: 'int' })
  examen_id: number;

  @PrimaryColumn({ name: 'tema_id', type: 'int' })
  tema_id: number;

  @Column({ type: 'int' })
  cantidad: number;

  /**
   * Nivel de dificultad común a las preguntas seleccionadas del tema.
   * `NULL` en criterios creados antes de exigir un nivel.
   */
  @Column({ type: 'varchar', length: 10, nullable: true })
  dificultad: string | null;

  /**
   * Puntaje uniforme que recibe cada pregunta del tema en una evaluación
   * aleatoria. `NULL` significa que se calcula repartiendo el total
   * configurado entre todas las preguntas seleccionadas.
   */
  @Column({
    name: 'puntaje_por_pregunta',
    type: 'numeric',
    nullable: true,
  })
  puntaje_por_pregunta: string | null;

  @ManyToOne(() => Examen, (examen) => examen.temas, {
    nullable: false,
  })
  @JoinColumn({ name: 'examen_id' })
  examen: Relation<Examen>;

  @ManyToOne(() => Tema, { nullable: false })
  @JoinColumn({ name: 'tema_id' })
  tema: Relation<Tema>;
}
