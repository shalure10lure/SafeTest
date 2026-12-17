import { Lightbulb } from 'lucide-react';

const INSTRUCCIONES = [
    'Pulsa «Formar automáticamente» para repartir a los estudiantes al azar, o crea equipos y agrégalos a mano.',
    'Revisa que no quede nadie en «Sin equipo»: esos estudiantes no podrán participar.',
];

/** Recuadro corto del paso «Equipos». Los demás pasos ya explican cada campo. */
export default function GuiaPaso() {
    return (
        <section aria-label="Qué hacer en este paso" className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm dark:border-blue-900 dark:bg-blue-950/40">
            <h2 className="flex items-center gap-2 font-semibold text-blue-900 dark:text-blue-100">
                <Lightbulb className="size-4" aria-hidden="true" /> Qué hacer en este paso
            </h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-blue-950 dark:text-blue-100">
                {INSTRUCCIONES.map((texto) => (
                    <li key={texto}>{texto}</li>
                ))}
            </ol>
        </section>
    );
}
