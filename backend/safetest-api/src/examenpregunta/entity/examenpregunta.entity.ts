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
import { Pregunta } from '../../pregunta/entity/pregunta.entity';

@Check('CHK_examen_pregunta_puntaje_positivo', '"puntaje" IS NULL OR "puntaje" > 0')
@Check(
  'CHK_examen_pregunta_puntajes_incisos_objeto',
  `"puntajes_incisos" IS NULL OR jsonb_typeof("puntajes_incisos") = 'object'`,
)
@Entity('examen_pregunta')
export class ExamenPregunta {
  @PrimaryColumn({ name: 'examen_id', type: 'int' })
  examen_id: number;

  @PrimaryColumn({ name: 'pregunta_id', type: 'int' })
  pregunta_id: number;

  @Column({ type: 'int' })
  orden: number;

  // Puntaje propio de la pregunta dentro de esta evaluación. Al agregarla se
  // inicializa con la suma de los `puntaje_max` de sus incisos y luego puede
  // diferir del banco. `NULL` en evaluaciones creadas antes de esta columna.
  @Column({
    type: 'numeric',
    precision: 12,
    scale: 2,
    nullable: true,
  })
  puntaje: string | null;

  // Pesos propios de esta evaluación para cada inciso de la pregunta. La suma
  // debe coincidir con `puntaje`. `NULL` significa que se usa el reparto
  // proporcional del banco (compatibilidad con evaluaciones anteriores).
  @Column({ name: 'puntajes_incisos', type: 'jsonb', nullable: true })
  puntajes_incisos: Record<string, number> | null;

  @ManyToOne(() => Examen, (examen) => examen.preguntas, {
    nullable: false,
  })
  @JoinColumn({ name: 'examen_id' })
  examen: Relation<Examen>;

  @ManyToOne(
    () => Pregunta,
    (pregunta) => pregunta.examenes,
    { nullable: false },
  )
  @JoinColumn({ name: 'pregunta_id' })
  pregunta: Relation<Pregunta>;
}
