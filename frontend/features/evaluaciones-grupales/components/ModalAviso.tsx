'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';

import { FORM_PRIMARY } from '@/components/ui/form-styles';

/** Aviso con un solo botón (por ejemplo «Nota guardada correctamente»). Se cierra con el botón o con Escape. */
export default function ModalAviso({
    abierto,
    titulo,
    children,
    onCerrar,
}: {
    abierto: boolean;
    titulo: string;
    children?: ReactNode;
    onCerrar: () => void;
}) {
    const tituloId = useId();
    const boton = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!abierto) return;
        boton.current?.focus();
        const alTeclear = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onCerrar();
        };
        document.addEventListener('keydown', alTeclear);
        return () => document.removeEventListener('keydown', alTeclear);
    }, [abierto, onCerrar]);

    if (!abierto) return null;
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" aria-hidden="true" onClick={onCerrar} />
            <div role="alertdialog" aria-modal="true" aria-labelledby={tituloId} className="relative w-full max-w-sm space-y-3 rounded-2xl border border-border bg-card p-6 text-center shadow-xl">
                <CheckCircle2 className="mx-auto size-10 text-emerald-600" aria-hidden="true" />
                <h2 id={tituloId} className="text-lg font-semibold">
                    {titulo}
                </h2>
                {children && <div className="text-sm text-muted-foreground">{children}</div>}
                <button ref={boton} type="button" className={`${FORM_PRIMARY} w-full`} onClick={onCerrar}>
                    Entendido
                </button>
            </div>
        </div>
    );
}
