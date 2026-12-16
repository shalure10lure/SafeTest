'use client';

import type { ReactNode } from 'react';
// Tipo del inciso que viene del backend
import type { IncisoCalificacion } from '../calificaciones.types';
import TextoConFormulas from '@/features/preguntas/components/TextoConFormulas';
import RecursosEnunciado from './RecursosEnunciado';

// Borrador que el docente va escribiendo; vive en el componente padre
// (RevisionEstudiante) para poder guardar todos los incisos de una sola vez
export interface BorradorValoracion {
  puntaje: string;
  retroalimentacion: string;
}

interface Props {
  id?: string; // id HTML para poder hacer scroll hasta este formulario
  numeroPregunta: number;
  preguntaId: number;
  enunciadoPregunta: string;
  inciso: IncisoCalificacion;
  bloqueado: boolean; // true si la revisión ya está confirmada/publicada o en curso
  guardando: boolean; // true mientras se guarda el lote
  borrador: BorradorValoracion; // valores actuales de los campos
  onCambiar: (valoracion: BorradorValoracion) => void; // avisa al padre de cada cambio
  errorValidacion?: string; // error del campo calculado por el padre
  onSiguiente?: () => void; // salta al siguiente inciso pendiente
  fotos?: ReactNode; // fotos del procedimiento del estudiante (si las hay)
}

// Etiquetas legibles para el estado de corrección del inciso
const etiquetas: Record<string, string> = {
  automatica: 'Automática',
  pendiente: 'Revisión necesaria',
  manual: 'Revisada manualmente',
  revisada: 'Puntaje ajustado',
};

export default function FormularioValoracion({
  id, numeroPregunta, preguntaId, enunciadoPregunta, inciso, bloqueado, guardando,
  borrador, onCambiar, errorValidacion, onSiguiente, fotos,
}: Props) {
  // Valores actuales del borrador
  const { puntaje, retroalimentacion } = borrador;

  // true si el estudiante no escribió texto
  const sinTexto = !(inciso.respuesta_texto ?? '').trim();
  // Opciones que el estudiante marcó
  const opcionesElegidas = inciso.opciones.filter((o) => o.seleccionada);
  // true si existe alguna solución de referencia para mostrar
  const contieneReferencia = inciso.solucion_referencia != null || inciso.solucion_numerica != null ||
    inciso.opciones.some((o) => o.correcta);

  return (
    <article id={id} className="scroll-mt-24 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Cabecera: pregunta, inciso y estado */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-blue-700 dark:text-blue-300">Pregunta {numeroPregunta} · inciso {inciso.letra}</span>
          <span className="text-xs text-slate-400">{inciso.tipo_respuesta.replaceAll('_', ' ')}</span>
        </div>
        <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${inciso.pendiente_revision ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200'}`}>
          {etiquetas[inciso.estado_correccion] ?? inciso.estado_correccion}
        </span>
      </div>
      <div className="space-y-4 p-4 sm:p-5">
        {/* Enunciado de la pregunta y del inciso */}
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-400">Pregunta</p>
          <p className="whitespace-pre-wrap text-sm font-semibold">{enunciadoPregunta}</p>
          {inciso.enunciado_inciso && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{inciso.enunciado_inciso}</p>}
          {/* Fórmula / tabla / imagen del ejercicio: lo que el estudiante vio */}
          <RecursosEnunciado preguntaId={preguntaId} />
        </div>

        {/* Respuesta del estudiante (texto, opciones y/o procedimiento) */}
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">Respuesta del estudiante</p>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-950/40">
            {inciso.tipo_respuesta === 'codigo' ? <p className="text-xs text-muted-foreground">Consulta el código y los veredictos en Entregas de programación.</p> : <>
            {!sinTexto && <p className="whitespace-pre-wrap break-words">{inciso.respuesta_texto}</p>}
            {opcionesElegidas.length > 0 ? (
              <div className={`${!sinTexto ? 'mt-2 ' : ''}space-y-1`}>
                {opcionesElegidas.map((o) => <p key={o.nro_opcion} className="text-blue-700 dark:text-blue-300">{o.nro_opcion}. {o.texto_opcion}</p>)}
              </div>
            ) : sinTexto ? <span className="italic text-slate-400">El estudiante no registró una respuesta en este inciso.</span> : null}
            {fotos}
            </>}
          </div>
        </div>

        {/* Solución esperada / rúbrica (desplegable) */}
        {contieneReferencia && (
          <details className="rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-slate-600 hover:text-blue-700 dark:text-slate-300">Ver solución esperada / rúbrica</summary>
            <div className="space-y-2 border-t border-slate-100 px-3 py-3 text-sm dark:border-slate-800">
              {inciso.solucion_numerica !== null && <p>Valor correcto: <strong>{inciso.solucion_numerica}</strong></p>}
              {inciso.solucion_referencia && <p className="leading-relaxed"><TextoConFormulas texto={inciso.solucion_referencia} /></p>}
              {inciso.opciones.filter((o) => o.correcta).map((o) => <p key={o.nro_opcion} className="text-emerald-700 dark:text-emerald-300">✓ {o.nro_opcion}. {o.texto_opcion}</p>)}
            </div>
          </details>
        )}

        {/* Campos de puntaje y retroalimentación */}
        <div className="grid gap-4 sm:grid-cols-[minmax(130px,145px)_1fr]">
          <div>
            <label htmlFor={`nota-${preguntaId}-${inciso.letra}`} className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">Puntaje asignado</label>
            <div className="flex items-center gap-1.5">
              <input
                id={`nota-${preguntaId}-${inciso.letra}`} type="number" inputMode="decimal"
                step="0.01" min="0" max={inciso.puntaje_max} value={puntaje}
                onChange={(e) => onCambiar({ ...borrador, puntaje: e.target.value })}
                disabled={bloqueado || guardando}
                placeholder="—"
                className="w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-center text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 disabled:cursor-not-allowed disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:disabled:bg-slate-800"
              />
              <span className="whitespace-nowrap text-sm text-slate-400">/ {inciso.puntaje_max}</span>
            </div>
            <p className="mt-1 text-[10px] text-slate-400">Máximo {inciso.puntaje_max}</p>
          </div>
          <div>
            <label htmlFor={`comentario-${preguntaId}-${inciso.letra}`} className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">Retroalimentación</label>
            <textarea
              id={`comentario-${preguntaId}-${inciso.letra}`} rows={3} maxLength={2000}
              disabled={bloqueado || guardando} value={retroalimentacion}
              onChange={(e) => onCambiar({ ...borrador, retroalimentacion: e.target.value })}
              placeholder="Observaciones sobre la respuesta…"
              className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 disabled:cursor-not-allowed disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:disabled:bg-slate-800"
            />
          </div>
          {/* RESOLUCIÓN: se usa la versión de main. Ya no hay botón "Guardar revisión"
              por inciso: el guardado se hace en lote desde RevisionEstudiante. */}
          {onSiguiente && (
            <div className="flex justify-end border-t border-slate-100 pt-3 sm:col-span-2 dark:border-slate-800">
              <button type="button" onClick={onSiguiente} disabled={bloqueado || guardando} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200">
                Ir al siguiente inciso →
              </button>
            </div>
          )}
          {errorValidacion && <p role="alert" className="text-xs text-red-700 dark:text-red-300 sm:col-span-2">{errorValidacion}</p>}
          {bloqueado && <p className="text-xs text-slate-500 dark:text-slate-400 sm:col-span-2">La calificación no se puede editar: la rendición está en curso o la revisión ya fue confirmada/publicada.</p>}
        </div>
      </div>
    </article>
  );
}







