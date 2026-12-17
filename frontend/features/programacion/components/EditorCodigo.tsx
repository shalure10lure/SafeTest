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
    casosPublicos?: readonly { orden: number; entrada: string; salida_esperada: string }[];
}

/** Editor controlado: el padre decide dónde guardar el código. No califica. */
export default function EditorCodigo({ lenguajes, lenguaje, codigo, onCambiarLenguaje,
    onCambiarCodigo, ejecutar, disabled = false, casosPublicos = [] }: Props) {
    const [entrada, setEntrada] = useState('');
    const [resultado, setResultado] = useState<ResultadoConsolaCodigo | null>(null);
    const [error, setError] = useState('');
    const [casoProbado, setCasoProbado] = useState<{ orden: number; coincide: boolean | null } | null>(null);
    const [ocupado, setOcupado] = useState(false);
    const [tema, setTema] = useState<'vs' | 'vs-dark'>('vs-dark');
    const enCurso = useRef(false);
    const bytesCodigo = new TextEncoder().encode(codigo).length;
    const bytesEntrada = new TextEncoder().encode(entrada).length;
    const bloqueado = disabled || ocupado;
    const codigoValido = codigo.trim().length > 0 && bytesCodigo <= 50_000
        && !codigo.includes('\0') && lenguajes.includes(lenguaje);
    const valido = codigoValido && bytesEntrada <= 10_000 && !entrada.includes('\0');

    function limpiarResultado() { setResultado(null); setError(''); setCasoProbado(null); }
    async function correr(caso?: { orden: number; entrada: string; salida_esperada: string }) {
        const datosEntrada = caso?.entrada ?? entrada;
        if (disabled || enCurso.current || !codigoValido || new TextEncoder().encode(datosEntrada).length > 10_000 || datosEntrada.includes('\0')) return;
        if (caso) setEntrada(caso.entrada);
        enCurso.current = true;
        setOcupado(true);
        limpiarResultado();
        try {
            const salida = await ejecutar({ lenguaje, codigo, entrada: datosEntrada });
            setResultado(salida);
            if (caso) {
                const normalizar = (valor: string) => valor.replace(/\r\n/g, '\n').replace(/\n$/, '');
                setCasoProbado({ orden: caso.orden, coincide: salida.estado === 'success' && !salida.truncado
                    ? normalizar(salida.salida) === normalizar(caso.salida_esperada) : null });
            }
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
            {casosPublicos.length > 0 && <div className="space-y-2">
                <h3 className="text-sm font-semibold">Casos públicos</h3>
                {casosPublicos.map(c => <div key={c.orden} className="rounded-lg border border-border p-3 space-y-2">
                    <p className="text-xs font-medium">Caso {c.orden}</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                        <div><p className="text-xs text-muted-foreground">Entrada</p><pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-sm">{c.entrada || '(vacía)'}</pre></div>
                        <div><p className="text-xs text-muted-foreground">Salida esperada</p><pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-sm">{c.salida_esperada || '(vacía)'}</pre></div>
                    </div>
                    <button type="button" disabled={bloqueado} className="text-sm text-primary underline disabled:opacity-50" onClick={() => { setEntrada(c.entrada); limpiarResultado(); }}>Usar entrada</button>
                    {' '}
                    <button type="button" disabled={bloqueado || !codigoValido} className="text-sm text-primary underline disabled:opacity-50" onClick={() => void correr(c)}>Probar caso</button>
                </div>)}
            </div>}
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
                {casoProbado && <p className="text-sm font-medium">Caso público {casoProbado.orden}: {casoProbado.coincide === null ? 'sin resultado comparable' : casoProbado.coincide ? 'salida correcta' : 'salida diferente'} (solo práctica)</p>}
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
