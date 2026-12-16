'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Copy, FileText, Layers, ListChecks } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Badge, Card } from '@/components/ui/Card';
import { FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { ROUTES } from '@/constants/routes';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';
import { cn } from '@/lib/utils';

import { ETIQUETA_VENTANA, tipoEvaluacion } from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { ItemListaEvaluacionGrupal, Modalidad, ModoRespuesta } from '../types';
import { useAccion } from '../useAccion';
import DuplicarDialog from './DuplicarDialog';
import FormularioEvaluacionGrupal from './FormularioEvaluacionGrupal';

type Etapa = 'elegir' | 'examen' | 'reutilizar' | 'datos';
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
    {
        clave: 'reutilizar' as const,
        titulo: 'Reutilizar una evaluación anterior',
        texto: 'Copia las instrucciones, la rúbrica, las preguntas y el documento guía de una que ya hiciste. Los equipos y notas no se copian.',
        ejemplo: 'Ahorra tiempo en un paralelo nuevo o un nuevo semestre.',
        icono: Copy,
    },
];

const MODOS_EXAMEN: { modo: ModoRespuesta; mezcla: boolean; titulo: string; texto: string }[] = [
    { modo: 'colaborativa', mezcla: false, titulo: 'Todo el equipo responde junto', texto: 'Una sola respuesta por pregunta, escrita entre todos (pueden usar un solo dispositivo).' },
    { modo: 'individual', mezcla: false, titulo: 'Cada integrante responde por su cuenta', texto: 'Todos responden las mismas preguntas; ves qué sabe cada uno.' },
    { modo: 'colaborativa', mezcla: true, titulo: 'Mezcla: yo elijo en cada pregunta', texto: 'Algunas preguntas las responde el equipo y otras cada integrante. Lo defines pregunta por pregunta.' },
];

/**
 * Primer paso de «Nueva evaluación grupal»: se elige QUÉ se quiere crear y solo
 * entonces se piden los datos. Reutilizar una anterior es una opción del mismo nivel.
 */
export default function AsistenteNuevaGrupal({ iniciarEnReutilizar = false }: { iniciarEnReutilizar?: boolean }) {
    const router = useRouter();
    const { ocupado, ejecutar } = useAccion();
    const [etapa, setEtapa] = useState<Etapa>(iniciarEnReutilizar ? 'reutilizar' : 'elegir');
    const [tipo, setTipo] = useState<TipoElegido | null>(null);

    const elegir = (clave: (typeof TIPOS)[number]['clave']) => {
        if (clave === 'proyecto') {
            setTipo({ nombre: 'Proyecto para hacer en casa', modalidad: 'documento', modo_respuesta: 'colaborativa' });
            setEtapa('datos');
        } else if (clave === 'mixto') {
            setTipo({ nombre: 'Proyecto con preguntas', modalidad: 'mixta', modo_respuesta: 'colaborativa' });
            setEtapa('datos');
        } else if (clave === 'examen') setEtapa('examen');
        else setEtapa('reutilizar');
    };

    if (etapa === 'reutilizar') return <ElegirParaReutilizar onVolver={() => setEtapa('elegir')} />;

    if (etapa === 'examen') {
        return (
            <div className="space-y-5">
                <button type="button" className={FORM_SECONDARY} onClick={() => setEtapa('elegir')}>
                    <ArrowLeft className="size-4" aria-hidden="true" /> Cambiar tipo
                </button>
                <div>
                    <h2 className="text-base font-semibold">Examen grupal: ¿quién responde las preguntas?</h2>
                    <p className="text-sm text-muted-foreground">Podrás cambiarlo después, pregunta por pregunta.</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Quién responde">
                    {MODOS_EXAMEN.map((opcion) => (
                        <button
                            key={opcion.titulo}
                            type="button"
                            role="radio"
                            aria-checked={false}
                            onClick={() => {
                                setTipo({ nombre: `Examen grupal · ${opcion.titulo}`, modalidad: 'preguntas', modo_respuesta: opcion.modo });
                                setEtapa('datos');
                            }}
                            className="rounded-xl border border-border bg-card p-4 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                        >
                            <p className="text-sm font-semibold">{opcion.titulo}</p>
                            <p className="mt-1 text-xs text-muted-foreground">{opcion.texto}</p>
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    if (etapa === 'datos' && tipo) {
        return (
            <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/5 p-4">
                    <div>
                        <p className="text-xs text-muted-foreground">Tipo elegido</p>
                        <p className="text-sm font-semibold">{tipo.nombre}</p>
                    </div>
                    <button type="button" className={FORM_SECONDARY} onClick={() => setEtapa('elegir')}>
                        <ArrowLeft className="size-4" aria-hidden="true" /> Cambiar tipo
                    </button>
                </div>
                <h2 className="text-base font-semibold">Datos básicos</h2>
                <FormularioEvaluacionGrupal
                    secciones={['informacion']}
                    tipoElegido={{ modalidad: tipo.modalidad, modo_respuesta: tipo.modo_respuesta }}
                    textoBoton="Crear y continuar"
                    ocupado={ocupado}
                    onGuardar={async (datos, paraleloId) => {
                        if (paraleloId === null) return;
                        const creada = await ejecutar(
                            () => servicio.crear({ ...datos, paralelo_id: paraleloId }),
                            'No se pudo crear la evaluación',
                            'Evaluación creada. Sigue con el paso 2.',
                        );
                        if (creada) router.push(ROUTES.docente.evaluacionGrupalSeccion(creada.evaluacion_grupal_id, 'actividad'));
                    }}
                />
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <div>
                <h2 className="text-base font-semibold">¿Qué quieres crear?</h2>
                <p className="text-sm text-muted-foreground">Elige una opción. Después te pediremos solo lo necesario para ese tipo.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2" role="radiogroup" aria-label="Tipo de evaluación grupal">
                {TIPOS.map(({ clave, titulo, texto, ejemplo, icono: Icono }) => (
                    <button
                        key={clave}
                        type="button"
                        role="radio"
                        aria-checked={false}
                        onClick={() => elegir(clave)}
                        className={cn(
                            'flex h-full flex-col gap-2 rounded-xl border bg-card p-5 text-left shadow-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring',
                            clave === 'reutilizar' ? 'border-dashed border-border' : 'border-border',
                        )}
                    >
                        <Icono className="size-6 text-primary" aria-hidden="true" />
                        <p className="text-sm font-semibold">{titulo}</p>
                        <p className="text-xs text-muted-foreground">{texto}</p>
                        <p className="mt-auto text-xs italic text-muted-foreground">{ejemplo}</p>
                    </button>
                ))}
            </div>
        </div>
    );
}

function ElegirParaReutilizar({ onVolver }: { onVolver: () => void }) {
    const router = useRouter();
    const { ocupado, ejecutar } = useAccion();
    const { datos: items, error } = useCargaPanel(() => servicio.listar(), 'No se pudieron cargar tus evaluaciones');
    const [base, setBase] = useState<ItemListaEvaluacionGrupal | null>(null);

    const crearCopia = async (datos: { titulo: string; paralelo_id: number }) => {
        if (!base) return;
        const copia = await ejecutar(() => servicio.duplicar(base.id, datos), 'No se pudo crear la copia', 'Copia creada como borrador.');
        setBase(null);
        if (copia) router.push(ROUTES.docente.evaluacionGrupalSeccion(copia.evaluacion_grupal_id, 'actividad'));
    };

    return (
        <div className="space-y-5">
            <button type="button" className={FORM_SECONDARY} onClick={onVolver}>
                <ArrowLeft className="size-4" aria-hidden="true" /> Cambiar tipo
            </button>
            <div>
                <h2 className="text-base font-semibold">Reutilizar una evaluación anterior</h2>
                <p className="text-sm text-muted-foreground">
                    Elige la que quieres usar como base. Se copian instrucciones, rúbrica, preguntas y documento guía; la copia queda como borrador.
                </p>
            </div>

            {error && <Alerta tono="error" titulo="No se pudieron cargar tus evaluaciones">{error}</Alerta>}
            {!items && !error && <p className="text-sm text-muted-foreground" aria-live="polite">Cargando…</p>}
            {items && items.length === 0 && (
                <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
                    Todavía no tienes evaluaciones grupales para reutilizar.
                </p>
            )}

            <ul className="grid gap-3 md:grid-cols-2">
                {items?.map((item) => (
                    <li key={item.id}>
                        <Card className="flex h-full flex-col gap-2 p-4">
                            <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-semibold">{item.titulo}</p>
                                <Badge tono={item.estado === 'publicada' ? 'emerald' : 'slate'}>
                                    {item.estado === 'publicada' ? ETIQUETA_VENTANA[item.estado_ventana] : 'Borrador'}
                                </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {tipoEvaluacion(item.modalidad)} · {[item.materia, item.paralelo].filter(Boolean).join(' · ')}
                            </p>
                            <button type="button" className={`${FORM_PRIMARY} mt-auto`} onClick={() => setBase(item)}>
                                <Copy className="size-4" aria-hidden="true" /> Usar como base
                            </button>
                        </Card>
                    </li>
                ))}
            </ul>

            {base && (
                <DuplicarDialog
                    key={base.id}
                    abierto
                    tituloOriginal={base.titulo}
                    paraleloActual={base.paralelo_id}
                    procesando={ocupado}
                    onConfirmar={(datos) => void crearCopia(datos)}
                    onCancelar={() => setBase(null)}
                />
            )}
        </div>
    );
}
