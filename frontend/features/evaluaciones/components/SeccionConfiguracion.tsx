import type { ReactNode } from 'react';

export default function SeccionConfiguracion({
    numero,
    titulo,
    descripcion,
    accion,
    children,
}: {
    numero: number;
    titulo: string;
    descripcion?: string;
    /** Enlace o botón alineado a la derecha del encabezado (ej. "Editar"). */
    accion?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-card p-4 shadow-sm sm:p-5">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {numero} · {titulo}
                    </h3>

                    {descripcion && (
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{descripcion}</p>
                    )}
                </div>

                {accion}
            </div>

            <div className="mt-4">{children}</div>
        </section>
    );
}




