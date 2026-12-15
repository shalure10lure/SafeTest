import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { Relation } from 'typeorm';
import { EjercicioCodigo } from './ejercicio-codigo.entity';

@Entity('caso_prueba_codigo')
@Unique('UQ_caso_prueba_codigo_orden', ['ejercicio_id', 'orden'])
@Check('CHK_caso_prueba_codigo_orden', '"orden" BETWEEN 1 AND 10')
@Check('CHK_caso_prueba_codigo_peso', '"peso" BETWEEN 1 AND 100')
@Check('CHK_caso_prueba_codigo_entrada', 'octet_length("entrada") <= 10000')
@Check('CHK_caso_prueba_codigo_salida', 'octet_length("salida_esperada") <= 10000')
export class CasoPruebaCodigo {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_caso_prueba_codigo' })
  caso_id: number;

  @Column({ type: 'int' })
  ejercicio_id: number;

  @Column({ type: 'int' })
  orden: number;

  @Column({ type: 'text' })
  entrada: string;

  @Column({ type: 'text' })
  salida_esperada: string;

  @Column({ type: 'int' })
  peso: number;

  @Column({ type: 'boolean', default: false })
  es_publico: boolean;

  @ManyToOne(() => EjercicioCodigo, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ejercicio_id', foreignKeyConstraintName: 'FK_caso_prueba_codigo_ejercicio' })
  ejercicio: Relation<EjercicioCodigo>;
}
