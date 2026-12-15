'use client';

import Editor, { loader } from '@monaco-editor/react';
import { useRef, useState } from 'react';
import type { LenguajeCodigo, ResultadoConsolaCodigo, SolicitudCodigo } from '../types';
import { mensajeDeError } from '@/features/evaluaciones/mensaje-error';

// Los archivos del editor se sirven desde SafeTest, no desde un CDN.
loader.config({ paths: { vs: '/monaco/vs' } });
const ETIQUETAS: Record<LenguajeCodigo, string> = { python3: 'Python 3.14', cpp: 'C++ (GCC 15)' };
const AREA = 'w-full min-w-0 resize-y rounded-lg border border-border bg-card px-3 py-2 font-mono text-sm text-foreground';

interface Props {
    lenguajes: readonly LenguajeCodigo[];
    lenguaje: LenguajeCodigo;
    codigo: string;
    onCambiarLenguaje: (lenguaje: LenguajeCodigo) => void;
    onCambiarCodigo: (codigo: string) => void;
    ejecutar: (solicitud: SolicitudCodigo) => Promise<ResultadoConsolaCodigo>;
    disabled?: boolean;
}

/** Editor controlado: el padre decide dónde guardar el código. No califica. */
export default function EditorCodigo({ lenguajes, lenguaje, codigo, onCambiarLenguaje,
    onCambiarCodigo, ejecutar, disabled = false }: Props) {
    const [entrada, setEntrada] = useState('');
    const [resultado, setResultado] = useState<ResultadoConsolaCodigo | null>(null);
    const [error, setError] = useState('');
    const [ocupado, setOcupado] = useState(false);
    const [tema, setTema] = useState<'vs' | 'vs-dark'>('vs-dark');
    const enCurso = useRef(false);
    const bytesCodigo = new TextEncoder().encode(codigo).length;
    const bytesEntrada = new TextEncoder().encode(entrada).length;
    const bloqueado = disabled || ocupado;
    const valido = codigo.trim().length > 0 && bytesCodigo <= 50_000 && bytesEntrada <= 10_000
        && !codigo.includes('\0') && !entrada.includes('\0') && lenguajes.includes(lenguaje);

    function limpiarResultado() { setResultado(null); setError(''); }
    async function correr() {
        if (disabled || enCurso.current || !valido) return;
        enCurso.current = true;
        setOcupado(true);
        limpiarResultado();
        try {
            setResultado(await ejecutar({ lenguaje, codigo, entrada }));
        } catch (e) {
            setError(mensajeDeError(e, 'No se pudo ejecutar el programa.'));
        } finally {
            enCurso.current = false;
            setOcupado(false);
        }
    }
    return (
        <section className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <label className="space-y-1 text-sm font-medium">
                    <span>Lenguaje</span>
                    <select className="block rounded-lg border border-border bg-card px-3 py-2 text-sm" value={lenguaje} disabled={bloqueado}
                        onChange={e => { onCambiarLenguaje(e.target.value as LenguajeCodigo); limpiarResultado(); }}>
                        {lenguajes.map(l => <option key={l} value={l}>{ETIQUETAS[l]}</option>)}
                    </select>
                </label>
                <button type="button" className="rounded-lg border border-border px-3 py-2 text-xs" onClick={() => setTema(t => t === 'vs' ? 'vs-dark' : 'vs')}>
                    {tema === 'vs-dark' ? 'Tema claro' : 'Tema oscuro'}
                </button>
            </div>
            <div className="overflow-hidden rounded-lg border border-border">
                <Editor height="320px" language={lenguaje === 'python3' ? 'python' : 'cpp'} theme={tema}
                    value={codigo} loading={<p className="p-4 text-sm text-muted-foreground">Cargando editor…</p>}
                    onChange={valor => { if (!bloqueado && valor !== undefined) { onCambiarCodigo(valor); limpiarResultado(); } }}
                    options={{ readOnly: bloqueado, automaticLayout: true, minimap: { enabled: false },
                        fontSize: 14, tabSize: 4, insertSpaces: true, scrollBeyondLastLine: false,
                        wordWrap: 'on', ariaLabel: 'Código fuente', contextmenu: false }} />
            </div>
            <p className="text-xs text-muted-foreground">Código: {bytesCodigo}/50000 bytes</p>
            <label className="block space-y-1 text-sm font-medium">
                <span>Entrada personalizada (stdin)</span>
                <textarea rows={3} className={AREA} spellCheck={false} value={entrada} disabled={bloqueado}
                    onChange={e => { setEntrada(e.target.value); limpiarResultado(); }} placeholder="Escribe los datos que leerá tu programa" />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">Entrada: {bytesEntrada}/10000 bytes</span>
                <button type="button" disabled={bloqueado || !valido} onClick={() => void correr()}
                    className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">
                    {ocupado ? 'Ejecutando…' : 'Ejecutar código'}
                </button>
            </div>
            <div aria-live="polite" aria-busy={ocupado} className="min-w-0 space-y-2 rounded-lg border border-border bg-muted/50 p-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Consola</h3>
                {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
                {ocupado && <p className="text-sm text-muted-foreground">Esperando al motor de ejecución…</p>}
                {!ocupado && !resultado && !error && <p className="text-sm text-muted-foreground">La salida aparecerá aquí.</p>}
                {resultado && <>
                    <p className="text-sm font-medium">{resultado.estado === 'success' ? 'Ejecución finalizada' : 'El programa devolvió un error'} · Código de salida: {resultado.codigo_salida}</p>
                    <p className="text-xs text-muted-foreground">{resultado.compilador} · Tiempo: {resultado.tiempo_segundos ?? '—'} s · Memoria: {resultado.memoria_kb ?? '—'} KB</p>
                    <div><p className="text-xs font-semibold">Salida estándar</p><pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-sm">{resultado.salida || '(sin salida)'}</pre></div>
                    {resultado.errores && <div><p className="text-xs font-semibold text-red-600 dark:text-red-400">Errores</p><pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-sm">{resultado.errores}</pre></div>}
                    {resultado.truncado && <p className="text-xs text-amber-700 dark:text-amber-300">La salida fue recortada.</p>}
                </>}
            </div>
            <p className="text-xs text-muted-foreground">Ejecutar no entrega ni califica la respuesta.</p>
        </section>
    );
}
