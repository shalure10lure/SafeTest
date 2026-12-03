'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { calificacionesService } from '../services/calificaciones.service';

interface Props {
  examenId: number;
  estado: string;
}

/**
 * Se integra en la columna ACCIONES de "Mis evaluaciones".
 * El estado 'publicado' indica que el examen se habilitó para rendir.
 * Solo mostramos "Ver resultados" si ya existe alguna entrega.
 */
export default function AccionResultadosEvaluacion({ examenId, estado }: Props) {
  const [entregas, setEntregas] = useState<number | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (estado !== 'publicado') return;
    let activo = true;
    calificacionesService.resumen(examenId)
      .then((resumen) => {
        if (activo) {
          setEntregas(resumen.estudiantes.filter((e) => e.estado === 'enviada' || e.estado === 'corregida').length);
        }
      })
      .catch(() => { if (activo) setError(true); });
    return () => { activo = false; };
  }, [examenId, estado]);

  if (estado !== 'publicado') return null;
  if (entregas === null && !error) {
    return <span className="inline-block text-xs text-muted-foreground">…</span>;
  }
  // Sin entregas todavía no hay nada que revisar: no se muestra ningún botón.
  if (entregas === 0) return null;
  return (
    <Link
      href={`/docente/evaluaciones/${examenId}/calificaciones`}
      className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-success/30 bg-success-background px-3 text-xs font-semibold text-success transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring"
      title={entregas === null ? 'Consultar las calificaciones' : `${entregas} entregas para revisar`}
    >
      Ver resultados <span aria-hidden="true">↗</span>{entregas !== null && <span>({entregas})</span>}
    </Link>
  );
}


