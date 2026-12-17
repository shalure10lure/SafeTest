'use client';

import { useEffect, useImperativeHandle, useState, type FormEvent, type Ref } from 'react';
import { Check, FileText, Layers, ListChecks } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Badge, Card } from '@/components/ui/Card';
import { FORM_INPUT, FORM_PRIMARY } from '@/components/ui/form-styles';
import { paralelosService } from '@/features/paralelos/services/paralelos.service';
import type { Paralelo } from '@/features/paralelos/types';
import { cn } from '@/lib/utils';

import { aInputFecha, desdeInputFecha } from '../formato';
import type { DatosEvaluacionGrupal, Modalidad, ModoRespuesta } from '../types';

const DURACIONES = [
    { etiqueta: '1 día', dias: 1, meses: 0 },
    { etiqueta: '2 días', dias: 2, meses: 0 },
    { etiqueta: '1 semana', dias: 7, meses: 0 },
    { etiqueta: '1 mes', dias: 0, meses: 1 },
];

/** Suma una duración a una fecha «YYYY-MM-DDTHH:mm» (hora local) y devuelve el mismo formato. */
export function sumarDuracion(desde: string, d: { dias: number; meses: number }): string {
    const f = new Date(desde);
    if (Number.isNaN(f.getTime())) return '';
    f.setMonth(f.getMonth() + d.meses);
    f.setDate(f.getDate() + d.dias);
    const dos = (n: number) => String(n).padStart(2, '0');
    return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}T${dos(f.getHours())}:${dos(f.getMinutes())}`;
}

/** Cada paso del asistente muestra solo su parte del formulario. */
export type SeccionFormulario = 'informacion' | 'actividad' | 'configuracion';

interface Props {
    /** Si se pasa, el formulario edita; si no, crea (y muestra el selector de paralelo). */
    inicial?: DatosEvaluacionGrupal;
    /** Qué partes mostrar. Por defecto, todas. */
    secciones?: SeccionFormulario[];
    /** Tipo ya elegido en el asistente: se usa como valor inicial y no se vuelve a preguntar. */
    tipoElegido?: { modalidad: Modalidad; modo_respuesta: ModoRespuesta };
    /** Sin texto no hay botón propio: guarda el «Siguiente» del paso. */
    textoBoton?: string;
    /** Permite validar el formulario desde fuera. */
    ref?: Ref<{ validar: () => DatosEvaluacionGrupal | null }>;
    ocupado: boolean;
    onGuardar: (datos: DatosEvaluacionGrupal, paraleloId: number | null) => void;
    onContenidoIaEdicion?: () => void;
}

const VACIO: DatosEvaluacionGrupal = {
    titulo: '',
    descripcion: null,
    instrucciones: null,
    rubrica: null,
    modalidad: 'documento',
    modo_respuesta: 'colaborativa',
    integrantes_por_equipo: 3,
    ver_otros_equipos: false,
    evaluacion_pares: true,
    ponderacion_grupal: 70,
    disponible_desde: null,
    disponible_hasta: null,
};

const MODALIDADES: { valor: Modalidad; titulo: string; texto: string; icono: typeof FileText }[] = [
    {
        valor: 'documento',
        titulo: 'Proyecto / documento',
        texto: 'Cada equipo entrega un archivo. La IA puede proponer una nota que tú apruebas.',
        icono: FileText,
    },
    {
        valor: 'preguntas',
        titulo: 'Preguntas',
        texto: 'Los equipos responden preguntas abiertas: juntos o cada integrante por su cuenta.',
        icono: ListChecks,
    },
    {
        valor: 'mixta',
        titulo: 'Proyecto y preguntas',
        texto: 'Un documento final del equipo más preguntas para responder.',
        icono: Layers,
    },
];

export default function FormularioEvaluacionGrupal({
    inicial,
    secciones = ['informacion', 'actividad', 'configuracion'],
    tipoElegido,
    textoBoton,
    ocupado,
    onGuardar,
    onContenidoIaEdicion,
    ref,
}: Props) {
    const editando = Boolean(inicial);
    const ver = (seccion: SeccionFormulario) => secciones.includes(seccion);
    const [datos, setDatos] = useState<DatosEvaluacionGrupal>(inicial ?? { ...VACIO, ...(tipoElegido ?? {}) });
    const [desde, setDesde] = useState(aInputFecha(inicial?.disponible_desde));
    const [hasta, setHasta] = useState(aInputFecha(inicial?.disponible_hasta));
    const [paralelos, setParalelos] = useState<Paralelo[]>([]);
    const [paraleloId, setParaleloId] = useState('');
    const [errorParalelos, setErrorParalelos] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        if (editando) return;
        paralelosService
            .getAll()
            .then(setParalelos)
            .catch(() => setErrorParalelos('No se pudieron cargar tus paralelos.'));
    }, [editando]);

    const cambiar = <K extends keyof DatosEvaluacionGrupal>(clave: K, valor: DatosEvaluacionGrupal[K]) =>
        setDatos((actual) => ({ ...actual, [clave]: valor }));

    const usaDocumento = datos.modalidad !== 'preguntas';
    const soloGrupal = datos.modalidad === 'documento';
    const requiereInstrucciones = datos.modalidad === 'preguntas';

    /** Devuelve los datos listos para guardar, o null si algo no es válido. */
    const validar = (): DatosEvaluacionGrupal | null => {
        setError('');
        const fallar = (mensaje: string) => {
            setError(mensaje);
            return null;
        };

        if (ver('informacion')) {
            if (!datos.titulo.trim()) return fallar('Escribe un título para la evaluación.');
            if (!editando && !paraleloId) return fallar('Selecciona el paralelo al que va dirigida.');
            if (
                !Number.isInteger(datos.integrantes_por_equipo) ||
                datos.integrantes_por_equipo < 2 ||
                datos.integrantes_por_equipo > 10
            ) {
                return fallar('Indica un máximo de entre 2 y 10 integrantes por equipo.');
            }
        }
        if (ver('configuracion') && desde && hasta && new Date(hasta) <= new Date(desde)) {
            return fallar('La fecha límite debe ser posterior a la fecha de inicio.');
        }
        if (ver('actividad') && requiereInstrucciones && !datos.instrucciones?.trim()) {
            return fallar('Escribe las instrucciones generales obligatorias del examen grupal.');
        }

        return {
            ...datos,
            titulo: datos.titulo.trim(),
            ...(soloGrupal ? { evaluacion_pares: false, ponderacion_grupal: 100 } : {}),
            disponible_desde: ver('configuracion') ? desdeInputFecha(desde) : datos.disponible_desde,
            disponible_hasta: ver('configuracion') ? desdeInputFecha(hasta) : datos.disponible_hasta,
        };
    };

    useImperativeHandle(ref, () => ({ validar }));

    const enviar = (evento: FormEvent) => {
        evento.preventDefault();
        const listos = validar();
        if (listos) onGuardar(listos, editando ? null : Number(paraleloId));
    };

    return (
        <form onSubmit={enviar} className="space-y-6" noValidate>
            {error && <Alerta tono="error" titulo={error} />}
            {errorParalelos && <Alerta tono="error" titulo={errorParalelos} />}
            <p className="text-xs text-muted-foreground">
                <span className="font-semibold text-destructive" aria-hidden="true">*</span> Campos obligatorios
            </p>

            {ver('informacion') && (
                <>
                    <Card className="space-y-4 p-5">
                        <h2 className="text-sm font-semibold">Datos de la evaluación</h2>

                        <div className="grid gap-4 md:grid-cols-2">
                            <label className="block space-y-1.5 text-sm font-medium">
                                <span>
                                    Título <span className="font-normal text-destructive">*</span>
                                </span>
                                <input
                                    className={FORM_INPUT}
                                    value={datos.titulo}
                                    maxLength={200}
                                    required
                                    aria-required="true"
                                    onChange={(e) => cambiar('titulo', e.target.value)}
                                    placeholder="Ej.: Proyecto de investigación — Unidad 2"
                                />
                            </label>
                            {!editando && (
                                <label className="block space-y-1.5 text-sm font-medium">
                                    <span>
                                        Paralelo <span className="font-normal text-destructive">*</span>
                                    </span>
                                    <select
                                        className={FORM_INPUT}
                                        value={paraleloId}
                                        required
                                        aria-required="true"
                                        onChange={(e) => setParaleloId(e.target.value)}
                                    >
                                        <option value="">Selecciona un paralelo…</option>
                                        {paralelos.map((p) => (
                                            <option key={p.paralelo_id} value={p.paralelo_id}>
                                                {p.materia?.nombre ?? 'Materia'} — {p.nombre_paralelo}
                                                {p.semestre ? ` (${p.semestre.gestion})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                    <span className="block text-xs font-normal text-muted-foreground">
                                        Los equipos se forman con estudiantes inscritos aquí; no podrás cambiarlo después.
                                    </span>
                                </label>
                            )}
                        </div>

                        <label className="block space-y-1.5 text-sm font-medium">
                            Descripción breve <span className="font-normal text-muted-foreground">(opcional)</span>
                            <textarea
                                className={cn(FORM_INPUT, 'min-h-20')}
                                value={datos.descripcion ?? ''}
                                maxLength={2000}
                                onChange={(e) => cambiar('descripcion', e.target.value || null)}
                            />
                        </label>
                    </Card>

                    <Card className="space-y-4 p-5">
                        <h2 className="text-sm font-semibold">{tipoElegido ? 'Equipos' : '¿Qué harán los equipos?'}</h2>
                        {!tipoElegido && (
                            <div className="grid gap-3 sm:grid-cols-3" role="group" aria-label="Modalidad">
                                {MODALIDADES.map(({ valor, titulo, texto, icono: Icono }) => (
                                    <button
                                        key={valor}
                                        type="button"
                                        aria-pressed={datos.modalidad === valor}
                                        onClick={() =>
                                        setDatos((actual) => ({
                                            ...actual,
                                            modalidad: valor,
                                            ...(actual.modalidad === 'documento' && valor !== 'documento'
                                                ? { ponderacion_grupal: 70, evaluacion_pares: true }
                                                : {}),
                                        }))
                                    }
                                        className={cn(
                                            'relative rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                                            datos.modalidad === valor
                                                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                                : 'border-border bg-card hover:bg-muted',
                                        )}
                                    >
                                        <span className="mb-3 flex items-start justify-between gap-2">
                                            <Icono className="size-5 text-primary" aria-hidden="true" />
                                            {datos.modalidad === valor && (
                                                <Badge tono="blue">
                                                    <Check className="mr-1 size-3" aria-hidden="true" /> Seleccionada
                                                </Badge>
                                            )}
                                        </span>
                                        <span className="block text-sm font-semibold">{titulo}</span>
                                        <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{texto}</span>
                                    </button>
                                ))}
                            </div>
                        )}

                        <label className="block max-w-xs space-y-1.5 text-sm font-medium">
                            <span className="block">Máximo de integrantes por equipo</span>
                            <input
                                type="number"
                                min={2}
                                max={10}
                                step={1}
                                aria-describedby="ayuda-integrantes"
                                aria-invalid={Boolean(
                                    error &&
                                        (!Number.isInteger(datos.integrantes_por_equipo) ||
                                            datos.integrantes_por_equipo < 2 ||
                                            datos.integrantes_por_equipo > 10),
                                )}
                                className={FORM_INPUT}
                                value={datos.integrantes_por_equipo}
                                onChange={(e) => cambiar('integrantes_por_equipo', Number(e.target.value))}
                            />
                            <span id="ayuda-integrantes" className="block text-xs font-normal text-muted-foreground">
                                Número entero entre 2 y 10.
                            </span>
                        </label>
                    </Card>
                </>
            )}

            {ver('actividad') && (
                <Card className="space-y-4 p-5">
                    <h2 className="text-sm font-semibold">Qué deben entregar o responder</h2>

                    {(usaDocumento || requiereInstrucciones) && (
                        <div className={usaDocumento ? 'grid gap-5 lg:grid-cols-2' : 'grid gap-5'}>
                            <label className="block space-y-1.5 text-sm font-medium">
                                {requiereInstrucciones ? 'Instrucciones generales' : 'Instrucciones del proyecto o documento'}
                                {requiereInstrucciones && <span className="ml-1 text-destructive">*</span>}
                                <textarea
                                    className={cn(FORM_INPUT, 'min-h-32')}
                                    value={datos.instrucciones ?? ''}
                                    maxLength={8000}
                                    required={requiereInstrucciones}
                                    aria-required={requiereInstrucciones}
                                    onChange={(e) => {
                                        onContenidoIaEdicion?.();
                                        cambiar('instrucciones', e.target.value || null);
                                    }}
                                    placeholder={
                                        requiereInstrucciones
                                            ? 'Explica el propósito, las reglas y cómo deben responder las preguntas…'
                                            : 'Qué deben entregar, extensión, formato, temas a cubrir…'
                                    }
                                />
                                <span className="block text-xs font-normal text-muted-foreground">
                                    {requiereInstrucciones
                                        ? 'Todos los estudiantes verán estas instrucciones. El examen grupal no usa documento guía.'
                                        : 'Los estudiantes lo leen y la IA lo usa para saber qué se pedía. Si prefieres, sube un documento guía más abajo.'}
                                </span>
                            </label>

                            <label className="block space-y-1.5 text-sm font-medium">
                                Rúbrica o criterios de evaluación
                                <textarea
                                    className={cn(FORM_INPUT, 'min-h-32')}
                                    value={datos.rubrica ?? ''}
                                    maxLength={8000}
                                    onChange={(e) => {
                                        onContenidoIaEdicion?.();
                                        cambiar('rubrica', e.target.value || null);
                                    }}
                                    placeholder={'Ej.:\n- Desarrollo del tema (40 pts)\n- Estructura y claridad (30 pts)\n- Conclusiones (30 pts)'}
                                />
                                <span className="block text-xs font-normal text-muted-foreground">
                                    {requiereInstrucciones
                                        ? 'La IA usa estos criterios junto con las instrucciones para generar preguntas.'
                                        : 'Los estudiantes la ven para saber cómo se evalúa, y la IA la aplica al corregir.'}
                                </span>
                            </label>
                        </div>
                    )}

                </Card>
            )}

            {ver('configuracion') && (
                <>
                    <Card className="space-y-4 p-5">
                        <h2 className="text-sm font-semibold">Calificación y equipos</h2>

                        {soloGrupal ? (
                            <Alerta tono="info" titulo="Calificación exclusivamente grupal">
                                Todos los integrantes reciben la misma nota del equipo. No se solicitan notas individuales ni valoraciones entre compañeros.
                            </Alerta>
                        ) : (
                            <>
                        <div className="space-y-2">
                            <label htmlFor="ponderacion" className="block text-sm font-medium">
                                ¿Cuánto vale cada nota?
                            </label>
                            <input
                                id="ponderacion"
                                type="range"
                                min={0}
                                max={100}
                                step={5}
                                value={datos.ponderacion_grupal}
                                onChange={(e) => cambiar('ponderacion_grupal', Number(e.target.value))}
                                className="w-full accent-primary"
                            />
                            <div className="flex justify-between text-sm">
                                <span>
                                    <strong>{datos.ponderacion_grupal}%</strong> nota del equipo
                                </span>
                                <span>
                                    <strong>{100 - datos.ponderacion_grupal}%</strong> nota individual
                                </span>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                La nota del equipo mide el resultado del trabajo. La individual mide el aporte y los conocimientos de cada estudiante. Nota
                                final = equipo × {datos.ponderacion_grupal}% + individual × {100 - datos.ponderacion_grupal}%.
                            </p>
                        </div>

                        <label className="flex items-start gap-3 text-sm">
                            <input
                                type="checkbox"
                                className="mt-1 size-4 accent-primary"
                                checked={datos.evaluacion_pares}
                                onChange={(e) => cambiar('evaluacion_pares', e.target.checked)}
                            />
                            <span>
                                <strong className="font-medium">Pedir autoevaluación y valoración entre compañeros</strong>
                                <span className="block text-xs text-muted-foreground">
                                    Cada estudiante valora su aporte y el de su equipo (1 a 5). Solo tú ves los resultados y comentarios; te ayudan a decidir la
                                    nota individual.
                                </span>
                            </span>
                        </label>
                            </>
                        )}

                        <label className="flex items-start gap-3 text-sm">
                            <input
                                type="checkbox"
                                className="mt-1 size-4 accent-primary"
                                checked={datos.ver_otros_equipos}
                                onChange={(e) => cambiar('ver_otros_equipos', e.target.checked)}
                            />
                            <span>
                                <strong className="font-medium">
                                    Permitir que los estudiantes vean quiénes integran los demás equipos
                                </strong>
                                <span className="block text-xs text-muted-foreground">
                                    Si activas esta opción, cada estudiante podrá consultar los nombres de los integrantes de todos los equipos de esta evaluación. Si está desactivada, solo podrá ver a los integrantes de su propio equipo.
                                </span>
                            </span>
                        </label>
                    </Card>

                    <Card className="space-y-4 p-5">
                        <h2 className="text-sm font-semibold">Fechas</h2>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className="block space-y-1.5 text-sm font-medium">
                                Disponible desde <span className="font-normal text-muted-foreground">(opcional)</span>
                                <input type="datetime-local" className={FORM_INPUT} value={desde} onChange={(e) => setDesde(e.target.value)} />
                            </label>
                            <label className="block space-y-1.5 text-sm font-medium">
                                Fecha límite <span className="font-normal text-muted-foreground">(opcional)</span>
                                <input type="datetime-local" className={FORM_INPUT} value={hasta} onChange={(e) => setHasta(e.target.value)} />
                            </label>
                        </div>
                        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Duración rápida">
                            <span className="text-xs text-muted-foreground">Duración rápida desde «Disponible desde»:</span>
                            {DURACIONES.map((d) => (
                                <button
                                    key={d.etiqueta}
                                    type="button"
                                    className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                                    disabled={!desde}
                                    title={desde ? undefined : 'Primero elige la fecha de inicio'}
                                    onClick={() => setHasta(sumarDuracion(desde, d))}
                                >
                                    {d.etiqueta}
                                </button>
                            ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Fuera de estas fechas los estudiantes pueden leer la actividad, pero no modificar ni entregar nada. Sin fechas, siempre está abierta.
                        </p>
                    </Card>
                </>
            )}

            {textoBoton && (
                <div className="flex justify-end">
                    <button type="submit" className={FORM_PRIMARY} disabled={ocupado}>
                        {ocupado ? 'Guardando…' : textoBoton}
                    </button>
                </div>
            )}
        </form>
    );
}
