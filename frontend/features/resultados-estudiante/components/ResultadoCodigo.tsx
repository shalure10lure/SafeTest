import type { ResultadoCodigoEstudiante } from '../codigo-resultado.types';

const VEREDICTOS: Record<ResultadoCodigoEstudiante['casos_publicos'][number]['estado'], string> = {
    correcto: 'Correcto', incorrecto: 'Incorrecto', sin_respuesta: 'Sin respuesta',
    tiempo_excedido: 'Tiempo excedido', error_ejecucion: 'Error de ejecución o compilación', limite_recursos: 'Límite de recursos',
};

/** Solo lectura: no ejecutar el código ni hacer consultas independientes. */
export default function ResultadoCodigo({ entrega }: { entrega: ResultadoCodigoEstudiante | null }) {
    return (
        <section className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4" aria-label="Resultado de programación">
            <h3 className="text-sm font-semibold">Resultado de programación</h3>
            {entrega ? <>
                <div className="grid gap-3 sm:grid-cols-2">
                    <div><p className="text-xs text-muted-foreground">Lenguaje entregado</p><strong className="text-sm">{entrega.lenguaje === 'python3' ? 'Python 3' : entrega.lenguaje === 'cpp' ? 'C++' : 'Sin lenguaje'}</strong></div>
                    <div><p className="text-xs text-muted-foreground">Resultado del motor</p><strong className="text-sm">{entrega.porcentaje_motor === null ? 'No disponible' : `${entrega.porcentaje_motor}%`}</strong></div>
                </div>
                <details className="rounded-lg border border-border">
                    <summary className="cursor-pointer px-3 py-2 text-sm font-medium">Ver mi código entregado</summary>
                    {entrega.codigo?.trim() ? <pre className="max-h-80 overflow-auto bg-slate-950 p-3 text-xs text-slate-100"><code>{entrega.codigo}</code></pre> : <p className="p-3 text-xs text-muted-foreground">No se entregó código con contenido.</p>}
                </details>
                {entrega.casos_publicos.length > 0 && <div className="space-y-2">
                    <h4 className="text-sm font-medium">Casos públicos</h4>
                    <ul className="space-y-1 text-sm">
                        {entrega.casos_publicos.map((caso) => <li key={caso.orden} className="flex flex-wrap justify-between gap-2 rounded-md border border-border p-2">
                            <span>Caso {caso.orden}</span><span className={caso.estado === 'correcto' ? 'font-medium text-emerald-700 dark:text-emerald-300' : 'text-muted-foreground'}>{VEREDICTOS[caso.estado]}</span>
                        </li>)}
                    </ul>
                </div>}
                <p className="text-xs text-muted-foreground">El porcentaje del motor es informativo. La calificación oficial es la publicada por el docente. Los casos ocultos permanecen protegidos.</p>
            </> : <p className="text-sm text-muted-foreground">No hay una entrega de programación disponible.</p>}
        </section>
    );
}
