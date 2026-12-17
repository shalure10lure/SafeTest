'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, FileText, Layers, ListChecks } from 'lucide-react';

import { FORM_SECONDARY } from '@/components/ui/form-styles';
import { ROUTES } from '@/constants/routes';

import { EXAMEN_GRUPAL_PRESENCIAL_VISIBLE } from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { Modalidad, ModoRespuesta } from '../types';
import { useAccion } from '../useAccion';
import FormularioEvaluacionGrupal from './FormularioEvaluacionGrupal';

type Etapa = 'elegir' | 'examen' | 'datos';
interface TipoElegido {
    nombre: string;
    modalidad: Modalidad;
    modo_respuesta: ModoRespuesta;
}

const TIPOS = [
    {
        clave: 'proyecto' as const,
        titulo: 'Proyecto para hacer en casa',
        texto: 'Cada equipo entrega un documento (informe, trabajo, proyecto). Tú calificas con una rúbrica y la IA puede proponer la nota.',
        ejemplo: 'Ej.: informe de investigación, proyecto de Cálculo.',
        icono: FileText,
    },
    {
        clave: 'mixto' as const,
        titulo: 'Proyecto con preguntas',
        texto: 'Un documento del equipo más preguntas. En cada pregunta eliges si responde el equipo o cada integrante.',
        ejemplo: 'Ej.: proyecto final + preguntas de defensa.',
        icono: Layers,
    },
    {
        clave: 'examen' as const,
        titulo: 'Examen grupal (solo preguntas)',
        texto: 'Los equipos responden preguntas que tú escribes. Puede ser todo el equipo junto, cada uno, o una mezcla.',
        ejemplo: 'Ej.: práctica en parejas, prueba en equipo.',
        icono: ListChecks,
    },
];

const MODOS_EXAMEN: { modo: ModoRespuesta; mezcla: boolean; titulo: string; texto: string }[] = [
    { modo: 'colaborativa', mezcla: false, titulo: 'Todo el equipo responde junto', texto: 'Una sola respuesta por pregunta, escrita entre todos (pueden usar un solo dispositivo).' },
    { modo: 'individual', mezcla: false, titulo: 'Cada integrante responde por su cuenta', texto: 'Todos responden las mismas preguntas; ves qué sabe cada uno.' },
    { modo: 'colaborativa', mezcla: true, titulo: 'Mezcla: yo elijo en cada pregunta', texto: 'Algunas preguntas las responde el equipo y otras cada integrante. Lo defines pregunta por pregunta.' },
];

/**
 * Primer paso de «Nueva evaluación grupal»: se elige QUÉ se quiere crear y solo
 * entonces se piden los datos. Reutilizar se hace desde cada evaluación.
 */
export default function AsistenteNuevaGrupal() {
    const router = useRouter();
    const { ocupado, ejecutar } = useAccion();
    const [etapa, setEtapa] = useState<Etapa>('elegir');
    const [tipo, setTipo] = useState<TipoElegido | null>(null);
    // Candado contra doble envío: solo se libera si la creación falla.
    const creando = useRef(false);
    const [enviando, setEnviando] = useState(false);

    const elegir = (clave: (typeof TIPOS)[number]['clave']) => {
        if (clave === 'proyecto') {
            setTipo({ nombre: 'Proyecto para hacer en casa', modalidad: 'documento', modo_respuesta: 'colaborativa' });
            setEtapa('datos');
        } else if (clave === 'mixto') {
            setTipo({ nombre: 'Proyecto con preguntas', modalidad: 'mixta', modo_respuesta: 'colaborativa' });
            setEtapa('datos');
        } else setEtapa('examen');
    };

    if (etapa === 'examen') {
        return (
            <div className="space-y-5">
                <button type="button" className={FORM_SECONDARY} onClick={() => setEtapa('elegir')}>
                    <ArrowLeft className="size-4" aria-hidden="true" /> Cambiar tipo
                </button>
                <div className="space-y-1 border-b border-border pb-4">
                    <h2 className="text-lg font-semibold tracking-tight">¿Quién responde las preguntas?</h2>
                    <p className="text-sm text-muted-foreground">Elige una opción inicial; podrás cambiarla después, pregunta por pregunta.</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                    {MODOS_EXAMEN.map((opcion) => (
                        <button
                            key={opcion.titulo}
                            type="button"
                            onClick={() => {
                                setTipo({ nombre: `Examen grupal · ${opcion.titulo}`, modalidad: 'preguntas', modo_respuesta: opcion.modo });
                                setEtapa('datos');
                            }}
                            className="group flex min-h-40 flex-col rounded-xl border border-border bg-card p-4 text-left shadow-sm transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-ring"
                        >
                            <span className="text-sm font-semibold">{opcion.titulo}</span>
                            <span className="mt-2 text-xs leading-relaxed text-muted-foreground">{opcion.texto}</span>
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    if (etapa === 'datos' && tipo) {
        return (
            <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm font-semibold">{tipo.nombre}</p>
                    <button type="button" className={FORM_SECONDARY} onClick={() => setEtapa('elegir')}>
                        <ArrowLeft className="size-4" aria-hidden="true" /> Cambiar tipo
                    </button>
                </div>
                <FormularioEvaluacionGrupal
                    secciones={['informacion']}
                    tipoElegido={{ modalidad: tipo.modalidad, modo_respuesta: tipo.modo_respuesta }}
                    textoBoton="Siguiente"
                    ocupado={ocupado || enviando}
                    onGuardar={async (datos, paraleloId) => {
                        if (paraleloId === null || creando.current) return;
                        creando.current = true;
                        setEnviando(true);
                        const creada = await ejecutar(
                            () => servicio.crear({ ...datos, paralelo_id: paraleloId }),
                            'No se pudo crear la evaluación',
                            'Evaluación creada. Sigue con el paso 2.',
                        );
                        if (creada) {
                            router.push(ROUTES.docente.evaluacionGrupalSeccion(creada.evaluacion_grupal_id, 'actividad'));
                            return;
                        }
                        creando.current = false;
                        setEnviando(false);
                    }}
                />
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <h2 className="text-lg font-semibold tracking-tight">¿Qué quieres crear?</h2>
            <div className="grid gap-4 sm:grid-cols-3">
                {TIPOS.filter(({ clave }) => clave !== 'examen' || EXAMEN_GRUPAL_PRESENCIAL_VISIBLE).map(({ clave, titulo, texto, ejemplo, icono: Icono }) => (
                    <button
                        key={clave}
                        type="button"
                        onClick={() => elegir(clave)}
                        className="group flex h-full min-h-52 flex-col gap-2 rounded-xl border border-border bg-card p-5 text-left shadow-sm transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-ring"
                    >
                        <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <Icono className="size-5" aria-hidden="true" />
                        </span>
                        <span className="text-sm font-semibold">{titulo}</span>
                        <span className="text-xs leading-relaxed text-muted-foreground">{texto}</span>
                        <span className="mt-auto border-t border-border pt-3 text-xs italic text-muted-foreground">{ejemplo}</span>
                    </button>
                ))}
            </div>
        </div>
    );
}
