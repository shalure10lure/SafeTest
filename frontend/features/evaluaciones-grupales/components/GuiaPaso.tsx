import { Lightbulb } from 'lucide-react';

import type { Modalidad } from '../types';

type Paso = 'informacion' | 'actividad' | 'equipos' | 'configuracion';

function instrucciones(paso: Paso, modalidad: Modalidad): string[] {
    switch (paso) {
        case 'informacion':
            return ['Revisa el título, la descripción y el tamaño máximo de los equipos.', 'Pulsa «Guardar y continuar».'];
        case 'actividad': {
            const proyecto = [
                'Escribe las instrucciones: qué debe entregar cada equipo (o sube un documento guía más abajo).',
                'Escribe la rúbrica: cómo vas a calificar. La verán los estudiantes y la usará la IA.',
            ];
            const instruccionesExamen = ['Escribe las instrucciones generales que verán todos los estudiantes.'];
            const preguntas = [
                'Agrega las preguntas con «Agregar pregunta» y guarda.',
                'En cada pregunta elige si responde el equipo (una respuesta) o cada integrante.',
            ];
            return [
                ...(modalidad !== 'preguntas' ? proyecto : instruccionesExamen),
                ...(modalidad !== 'documento' ? preguntas : []),
                'Cada bloque tiene su propio botón de guardar. Cuando termines, pulsa «Siguiente paso».',
            ];
        }
        case 'equipos':
            return [
                'Pulsa «Formar automáticamente» para repartir a los estudiantes al azar, o crea equipos y agrégalos a mano.',
                'Revisa que no quede nadie en «Sin equipo»: esos estudiantes no podrán participar.',
            ];
        case 'configuracion':
            return [
                ...(modalidad === 'documento'
                    ? ['La nota del equipo será la calificación final de todos sus integrantes.']
                    : [
                          'Decide cuánto vale la nota del equipo y cuánto la individual.',
                          'Elige si los estudiantes se valoran entre sí (te ayuda a calificar el aporte de cada uno).',
                    ]),
                'Opcional: fechas de inicio y límite. Sin fechas, la evaluación siempre está abierta.',
            ];
    }
}

/** Recuadro corto al inicio de cada paso: qué hacer, en orden. */
export default function GuiaPaso({ paso, modalidad }: { paso: Paso; modalidad: Modalidad }) {
    return (
        <section aria-label="Qué hacer en este paso" className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm dark:border-blue-900 dark:bg-blue-950/40">
            <h2 className="flex items-center gap-2 font-semibold text-blue-900 dark:text-blue-100">
                <Lightbulb className="size-4" aria-hidden="true" /> Qué hacer en este paso
            </h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-blue-950 dark:text-blue-100">
                {instrucciones(paso, modalidad).map((texto) => (
                    <li key={texto}>{texto}</li>
                ))}
            </ol>
        </section>
    );
}
