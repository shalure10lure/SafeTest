'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileUp, RefreshCw, Search, Send, Users } from 'lucide-react';

import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { useParalelos } from '@/features/paralelos/hooks/useParalelos';
import { paraleloEstudiantesService } from '@/features/paralelos/services/paralelo-estudiantes.service';
import { describirError } from '@/lib/mensajes';

import { invitacionService, type CrearInvitacionesLoteResponse } from '../services/invitacion.service';
import { analizarCorreos } from '../lib-correos';

interface Props {
    paraleloId: number;
    /** ¿El docente ya conectó Gmail? Sin eso no se puede enviar. */
    conectado: boolean;
    /** Correos que ya están inscritos o con invitación pendiente en este paralelo. */
    correosOcupados: Set<string>;
    /** Se llama cuando el servidor terminó (para refrescar el historial). */
    onTerminado: (resultado: CrearInvitacionesLoteResponse) => void;
}

interface Conocido {
    correo: string;
    nombre: string;
}

const MAX_POR_ENVIO = 100;

/**
 * Invitar estudiantes en grupo:
 *  1. Pegar una lista de correos (por ejemplo una columna copiada de Excel) o
 *     importar un archivo .csv / .txt.
 *  2. O marcar estudiantes que ya tienes en otros paralelos.
 * Todo se envía con una sola acción.
 */
export default function InvitacionMasiva({ paraleloId, conectado, correosOcupados, onTerminado }: Props) {
    const { paralelos } = useParalelos();

    const [texto, setTexto] = useState('');
    const [elegidos, setElegidos] = useState<Set<string>>(new Set());
    const [busqueda, setBusqueda] = useState('');
    const [conocidos, setConocidos] = useState<Conocido[]>([]);
    const [cargandoConocidos, setCargandoConocidos] = useState(false);
    const [mostrarConocidos, setMostrarConocidos] = useState(false);

    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState<{ titulo: string; detalle: string } | null>(null);
    const [resultado, setResultado] = useState<CrearInvitacionesLoteResponse | null>(null);
    const archivoRef = useRef<HTMLInputElement>(null);

    // Estudiantes que el docente ya conoce por sus otros paralelos
    const idsOtros = paralelos
        .map((p) => p.paralelo_id)
        .filter((id) => id !== paraleloId)
        .sort((a, b) => a - b)
        .join(',');

    useEffect(() => {
        if (!mostrarConocidos || !idsOtros) return;
        let activo = true;
        setCargandoConocidos(true);

        Promise.allSettled(
            idsOtros.split(',').map((id) => paraleloEstudiantesService.listar(Number(id))),
        )
            .then((respuestas) => {
                if (!activo) return;
                const porCorreo = new Map<string, Conocido>();
                for (const r of respuestas) {
                    if (r.status !== 'fulfilled') continue;
                    for (const e of r.value.estudiantes) {
                        const correo = e.correo_institucional.trim().toLowerCase();
                        if (!porCorreo.has(correo)) {
                            porCorreo.set(correo, { correo, nombre: e.nombre_completo });
                        }
                    }
                }
                setConocidos([...porCorreo.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
            })
            .finally(() => {
                if (activo) setCargandoConocidos(false);
            });

        return () => {
            activo = false;
        };
    }, [mostrarConocidos, idsOtros]);

    const analisis = useMemo(() => analizarCorreos(texto), [texto]);

    // Lista final: lo escrito + lo marcado, sin los que ya están en este paralelo
    const { listos, yaEnParalelo } = useMemo(() => {
        const todos = new Set<string>([...analisis.validos, ...elegidos]);
        const ocupados: string[] = [];
        const libres: string[] = [];
        for (const correo of todos) {
            (correosOcupados.has(correo) ? ocupados : libres).push(correo);
        }
        return { listos: libres, yaEnParalelo: ocupados };
    }, [analisis.validos, elegidos, correosOcupados]);

    const conocidosVisibles = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        return conocidos.filter(
            (c) => !correosOcupados.has(c.correo) && (!q || c.nombre.toLowerCase().includes(q) || c.correo.includes(q)),
        );
    }, [conocidos, busqueda, correosOcupados]);

    function alternar(correo: string) {
        setElegidos((actual) => {
            const siguiente = new Set(actual);
            if (siguiente.has(correo)) siguiente.delete(correo);
            else siguiente.add(correo);
            return siguiente;
        });
    }

    async function importarArchivo(archivo: File | undefined) {
        if (!archivo) return;
        if (archivo.size > 1024 * 1024) {
            setError({ titulo: 'El archivo es muy grande', detalle: 'Usa un archivo de hasta 1 MB con una columna de correos.' });
            return;
        }
        const contenido = await archivo.text();
        setTexto((actual) => (actual.trim() ? `${actual.trim()}\n${contenido}` : contenido));
        setError(null);
        if (archivoRef.current) archivoRef.current.value = '';
    }

    async function enviar() {
        setError(null);
        setResultado(null);

        if (!conectado) {
            setError({
                titulo: 'Falta conectar Gmail',
                detalle: 'Conecta tu Gmail en la sección de arriba para poder enviar las invitaciones.',
            });
            return;
        }
        if (listos.length === 0) {
            setError({
                titulo: 'No hay correos para enviar',
                detalle: 'Escribe o pega al menos un correo válido, o marca estudiantes de la lista.',
            });
            return;
        }
        if (listos.length > MAX_POR_ENVIO) {
            setError({
                titulo: `Máximo ${MAX_POR_ENVIO} por envío`,
                detalle: `Tienes ${listos.length} correos. Envía los primeros ${MAX_POR_ENVIO} y luego el resto.`,
            });
            return;
        }

        setEnviando(true);
        try {
            const respuesta = await invitacionService.crearLote(paraleloId, listos);
            setResultado(respuesta);
            // Lo que se envió bien sale de la lista; lo omitido se queda para corregirlo
            const omitidos = new Set(respuesta.omitidas.map((o) => o.correo));
            setTexto(respuesta.omitidas.map((o) => o.correo).join('\n'));
            setElegidos((actual) => new Set([...actual].filter((c) => omitidos.has(c))));
            onTerminado(respuesta);
        } catch (fallo) {
            setError(describirError(fallo, 'No se pudieron enviar las invitaciones'));
        } finally {
            setEnviando(false);
        }
    }

    const hayAvisos = analisis.invalidos.length > 0 || analisis.repetidos > 0 || yaEnParalelo.length > 0;

    return (
        <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <h3 className="text-lg font-semibold text-foreground">Invitar estudiantes</h3>
            <p className="mt-1 text-sm text-muted-foreground">
                Pega varios correos a la vez (por ejemplo, una columna copiada de Excel) o elige
                estudiantes que ya tienes. Cada uno recibe su propio enlace.
            </p>

            <div className="mt-5 space-y-5">
                <div>
                    <label htmlFor="correos-masivos" className="mb-1.5 block text-sm font-medium text-foreground">
                        Correos de los estudiantes
                    </label>
                    <textarea
                        id="correos-masivos"
                        rows={6}
                        value={texto}
                        onChange={(e) => setTexto(e.target.value)}
                        placeholder={'ana@universidad.edu\nluis@universidad.edu\nmaria@universidad.edu'}
                        className={`${FORM_INPUT} resize-y font-mono`}
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                        <input
                            ref={archivoRef}
                            type="file"
                            accept=".csv,.txt,text/csv,text/plain"
                            className="sr-only"
                            id="archivo-correos"
                            onChange={(e) => void importarArchivo(e.target.files?.[0])}
                        />
                        <label htmlFor="archivo-correos" className={`${FORM_SECONDARY} cursor-pointer`}>
                            <FileUp className="size-4" aria-hidden="true" />
                            Importar CSV o TXT
                        </label>
                        <button
                            type="button"
                            onClick={() => setMostrarConocidos((v) => !v)}
                            aria-expanded={mostrarConocidos}
                            className={FORM_SECONDARY}
                        >
                            <Users className="size-4" aria-hidden="true" />
                            {mostrarConocidos ? 'Ocultar mis estudiantes' : 'Elegir de mis estudiantes'}
                        </button>
                    </div>
                </div>

                {mostrarConocidos && (
                    <div className="rounded-lg border border-border bg-muted/30 p-4">
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                            <input
                                type="search"
                                value={busqueda}
                                onChange={(e) => setBusqueda(e.target.value)}
                                placeholder="Buscar por nombre o correo"
                                aria-label="Buscar entre mis estudiantes"
                                className={`${FORM_INPUT} pl-9`}
                            />
                        </div>

                        {cargandoConocidos ? (
                            <p className="mt-3 text-sm text-muted-foreground">Cargando tus estudiantes…</p>
                        ) : conocidosVisibles.length === 0 ? (
                            <p className="mt-3 text-sm text-muted-foreground">
                                {conocidos.length === 0
                                    ? 'Aún no tienes estudiantes en otros paralelos.'
                                    : 'No hay estudiantes disponibles con esa búsqueda.'}
                            </p>
                        ) : (
                            <>
                                <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                                    <span>{conocidosVisibles.length} disponibles</span>
                                    <button
                                        type="button"
                                        className="font-medium text-primary hover:underline"
                                        onClick={() =>
                                            setElegidos((actual) => new Set([...actual, ...conocidosVisibles.map((c) => c.correo)]))
                                        }
                                    >
                                        Marcar todos
                                    </button>
                                </div>
                                <ul className="mt-2 max-h-64 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-card">
                                    {conocidosVisibles.map((c) => (
                                        <li key={c.correo}>
                                            <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-muted/60">
                                                <input
                                                    type="checkbox"
                                                    checked={elegidos.has(c.correo)}
                                                    onChange={() => alternar(c.correo)}
                                                    className="size-4 accent-[var(--primary)]"
                                                />
                                                <span className="min-w-0">
                                                    <span className="block truncate text-sm font-medium text-foreground">{c.nombre}</span>
                                                    <span className="block truncate text-xs text-muted-foreground">{c.correo}</span>
                                                </span>
                                            </label>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
                    </div>
                )}

                {/* Resumen en vivo de lo que se va a enviar */}
                <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm" aria-live="polite">
                    <p className="font-medium text-foreground">
                        {listos.length === 0
                            ? 'Aún no hay correos listos para enviar.'
                            : `${listos.length} ${listos.length === 1 ? 'correo listo' : 'correos listos'} para enviar`}
                    </p>
                    {hayAvisos && (
                        <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                            {analisis.invalidos.length > 0 && (
                                <li className="text-red-600 dark:text-red-400">
                                    {analisis.invalidos.length} no {analisis.invalidos.length === 1 ? 'parece un correo' : 'parecen correos'}:{' '}
                                    {analisis.invalidos.slice(0, 3).join(', ')}
                                    {analisis.invalidos.length > 3 ? '…' : ''}
                                </li>
                            )}
                            {analisis.repetidos > 0 && <li>{analisis.repetidos} repetidos (se enviará una sola vez).</li>}
                            {yaEnParalelo.length > 0 && (
                                <li>{yaEnParalelo.length} ya están inscritos o tienen una invitación pendiente (se omiten).</li>
                            )}
                        </ul>
                    )}
                </div>

                {error && (
                    <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
                        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <span>
                            <strong className="block">{error.titulo}</strong>
                            {error.detalle}
                        </span>
                    </div>
                )}

                {resultado && (
                    <div role="status" className="rounded-lg border border-success/30 bg-success-background p-3 text-sm text-success">
                        <p className="flex items-center gap-2 font-medium">
                            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                            {resultado.message}
                        </p>
                        {resultado.omitidas.length > 0 && (
                            <ul className="mt-2 space-y-1 text-xs">
                                {resultado.omitidas.map((o) => (
                                    <li key={o.correo}>
                                        <strong>{o.correo}</strong>: {o.motivo}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}

                <div className="flex justify-end">
                    <button
                        type="button"
                        onClick={() => void enviar()}
                        disabled={enviando || !conectado}
                        className={FORM_PRIMARY}
                    >
                        {enviando ? <RefreshCw className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
                        {enviando
                            ? 'Enviando invitaciones…'
                            : listos.length > 1
                              ? `Enviar ${listos.length} invitaciones`
                              : 'Enviar invitación'}
                    </button>
                </div>
            </div>
        </section>
    );
}
