'use client';

import { RefreshCw } from 'lucide-react';
import Alerta from '@/components/ui/Alerta';
import AccesoRapido from '@/features/docente/components/AccesoRapido';
import BancoPreguntasResumen from '@/features/docente/components/BancoPreguntasResumen';
import EvaluacionesRecientes from '@/features/docente/components/EvaluacionesRecientes';
import ExamenBorradorCard from '@/features/docente/components/ExamenBorradorCard';
import ResumenCards from '@/features/docente/components/ResumenCards';
import SkeletonInicio from '@/features/docente/components/SkeletonInicio';
import { useResumenDocente } from '@/features/docente/hooks/useResumenDocente';

export default function DocenteInicioPage() {
    const { resumen, cargando, error, recargar } = useResumenDocente();
    return (
        <main className="@container mx-auto w-full min-w-0 max-w-7xl space-y-4 p-3 sm:p-6">
            {cargando && !resumen && <SkeletonInicio />}
            {error && (
                <Alerta tono="error" titulo={error.titulo} accion={
                    <button type="button" onClick={() => void recargar()}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-destructive/20 bg-card px-3 text-xs font-semibold text-destructive hover:bg-destructive/10 focus-visible:outline-2 focus-visible:outline-ring">
                        <RefreshCw className="size-3.5" aria-hidden="true" />
                        Reintentar
                    </button>
                }>{error.detalle}</Alerta>
            )}
            {resumen && (
                <>
                    <ResumenCards resumen={resumen} />
                    <div className="grid grid-cols-1 gap-4 @min-[880px]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                        <div className="min-w-0 space-y-4">
                            <EvaluacionesRecientes evaluaciones={resumen.evaluaciones} />
                            <BancoPreguntasResumen preguntasPorTipo={resumen.preguntasPorTipo} />
                        </div>
                        <div className="min-w-0 space-y-4">
                            {resumen.examenBorrador && <ExamenBorradorCard borrador={resumen.examenBorrador} />}
                            <AccesoRapido />
                        </div>
                    </div>
                </>
            )}
        </main>
    );
}
