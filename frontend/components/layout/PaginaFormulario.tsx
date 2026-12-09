// Sin 'use client': no usa hooks, así que sirve tanto en páginas de servidor
// (ej. paralelos/nuevo) como de cliente.
import type { ReactNode } from 'react'; // Tipo de los hijos y del panel
import { Lightbulb } from 'lucide-react'; // Icono del panel de ayuda

import BotonVolver from '@/components/ui/BotonVolver'; // Botón «← Volver» que ya usa el panel
import { cn } from '@/lib/utils'; // Utilidad para unir clases

// ─────────────────────────────────────────────────────────────────────────────
// PaginaFormulario
// Estructura ÚNICA de las pantallas «crear / nuevo» del docente.
// Antes cada pantalla usaba un ancho y una alineación distintos (max-w-2xl,
// max-w-3xl, max-w-[1400px]...), por eso quedaban huecos desiguales.
//   · Celular y tablet (< lg): una sola columna, el formulario ocupa todo el ancho.
//   · Escritorio (≥ lg): formulario flexible + columna lateral de ayuda de 20rem.
// El contenedor se centra con max-w-6xl para que los márgenes sean simétricos.
// ─────────────────────────────────────────────────────────────────────────────

interface PaginaFormularioProps {
    titulo: string; // Título de la pantalla (ej. «Crear tema»)
    descripcion?: string; // Texto corto bajo el título
    volverHref?: string; // Si se indica, muestra el botón «Volver»
    volverTexto?: string; // Texto del botón (ej. «Volver a temas»)
    panelLateral?: ReactNode; // Columna derecha (solo visible en escritorio)
    children: ReactNode; // El formulario
}

export default function PaginaFormulario({
    titulo,
    descripcion,
    volverHref,
    volverTexto = 'Volver',
    panelLateral,
    children,
}: PaginaFormularioProps) {
    return (
        // main: ancho máximo, centrado, con padding que crece (12px → 24px)
        <main className="mx-auto w-full min-w-0 max-w-6xl space-y-5 p-3 sm:p-6">
            {/* Encabezado alineado a la izquierda, igual en todas las pantallas */}
            <header className="space-y-3">
                {volverHref && <BotonVolver href={volverHref}>{volverTexto}</BotonVolver>}
                <div>
                    <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                        {titulo}
                    </h1>
                    {descripcion && (
                        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                            {descripcion}
                        </p>
                    )}
                </div>
            </header>

            {/* Rejilla: 1 columna en móvil; con panel, 2 columnas desde lg */}
            <div
                className={cn(
                    'grid items-start gap-6',
                    panelLateral && 'lg:grid-cols-[minmax(0,1fr)_20rem]',
                )}
            >
                {/* Los formularios existentes traen su propio max-w-2xl/3xl.
                    Estas variantes lo anulan SOLO aquí (más específicas que la
                    clase del formulario), sin tocar las pantallas de editar. */}
                <div className="min-w-0 [&>form]:max-w-none [&>section]:max-w-none">
                    {children}
                </div>

                {/* Panel lateral: oculto en móvil/tablet para no alargar la página;
                    en escritorio queda fijo al hacer scroll. */}
                {panelLateral && (
                    <aside className="hidden space-y-4 lg:sticky lg:top-6 lg:block">
                        {panelLateral}
                    </aside>
                )}
            </div>
        </main>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// PanelAyuda: tarjeta con consejos cortos para la columna lateral.
// Usa los mismos colores que la alerta «info» del proyecto.
// ─────────────────────────────────────────────────────────────────────────────
export function PanelAyuda({
    titulo = 'Antes de guardar',
    items,
}: {
    titulo?: string; // Encabezado del panel
    items: string[]; // Consejos (máximo 4 recomendado)
}) {
    return (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30">
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-blue-900 dark:text-blue-100">
                <Lightbulb className="size-4 shrink-0" aria-hidden="true" />
                {titulo}
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-foreground/80">
                {items.map((texto) => (
                    <li key={texto}>{texto}</li>
                ))}
            </ul>
        </div>
    );
}
