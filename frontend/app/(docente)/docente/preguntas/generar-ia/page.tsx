'use client';

import { useCallback, useState } from 'react';
import { Sparkles } from 'lucide-react';

import { Card } from '@/components/ui/Card';
import GeneracionIaForm from '@/features/iageneracion/components/GeneracionIaForm';
import GeneracionesRecientesIa from '@/features/iageneracion/components/GeneracionesRecientesIa';

export default function GenerarPreguntasIaPage() {
    const [recarga, setRecarga] = useState(0);
    const refrescar = useCallback(() => setRecarga((n) => n + 1), []);

    return (
        <main className="mx-auto w-full min-w-0 max-w-[1400px] space-y-5 p-3 sm:p-6">
            <Card className="flex items-start gap-4 p-5">
                <span
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary"
                    aria-hidden="true"
                >
                    <Sparkles className="size-5" />
                </span>

                <div className="min-w-0">
                    <h1 className="text-base font-semibold text-foreground">
                        Generar preguntas con IA
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Elige la materia y el tema, y agrega los tipos de pregunta que
                        necesites. Todo se procesa en segundo plano y tus propuestas
                        quedan guardadas hasta que las aceptes o descartes.
                    </p>
                </div>
            </Card>

            <GeneracionIaForm onLoteActualizado={refrescar} />

            <GeneracionesRecientesIa recargar={recarga} />
        </main>
    );
}


