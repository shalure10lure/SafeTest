'use client';

import { useParams } from 'next/navigation';
import AccesosEvaluacion from '@/features/evaluaciones/components/AccesosEvaluacion';
import RevisionCalificaciones from '@/features/evaluaciones/components/RevisionCalificaciones';

export default function ResultadosEvaluacionPage() {
  const params = useParams<{ id: string }>();
  const examenId = Number(params.id);

  if (!Number.isSafeInteger(examenId) || examenId <= 0) {
    return <p role="alert" className="p-6 text-sm text-red-700 dark:text-red-300">La evaluación no tiene un identificador válido.</p>;
  }
  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-4 pt-6 md:px-6">
        <AccesosEvaluacion examenId={examenId} actual="resultados" />
      </div>
      <RevisionCalificaciones examenId={examenId} />
    </>
  );
}


