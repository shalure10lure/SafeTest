'use client';

import { useState, type ReactNode } from 'react';
import { LENGUAJES_CODIGO } from '../configuracion-codigo';
import type { CasoPruebaCodigo, ConfiguracionCodigo, LenguajeCodigo } from '../types';

const AREA = 'w-full min-w-0 resize-y rounded-lg border border-border bg-card px-3 py-2 font-mono text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring';
const BOTON = 'rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50';

interface Props {
    value: ConfiguracionCodigo;
    onChange: (value: ConfiguracionCodigo) => void;
    error?: string;
    disabled?: boolean;
}

export default function ConfiguracionCodigoDocente({ value, onChange, error, disabled }: Props) {
    const total = value.casos.reduce((s, c) => s + c.peso, 0);
    function alternarLenguaje(lenguaje: LenguajeCodigo) {
        const activo = value.lenguajes_permitidos.includes(lenguaje);
        const codigo_inicial = { ...value.codigo_inicial };
        if (activo) delete codigo_inicial[lenguaje];
        onChange({ ...value, codigo_inicial, lenguajes_permitidos: activo
            ? value.lenguajes_permitidos.filter(l => l !== lenguaje)
            : [...value.lenguajes_permitidos, lenguaje] });
    }
    function cambiarCaso(indice: number, cambios: Partial<CasoPruebaCodigo>) {
        onChange({ ...value, casos: value.casos.map((c, i) => i === indice ? { ...c, ...cambios } : c) });
    }
    return (
        <fieldset disabled={disabled} className="min-w-0 space-y-4 rounded-xl border border-border bg-muted/60 p-4 sm:p-5">
            <legend className="px-2 text-sm font-semibold text-foreground">Configuración de programación</legend>
            <p className="text-xs text-muted-foreground">Los ejercicios se pueden guardar y editar. Su publicación en evaluaciones estará disponible cuando habilitemos la rendición de código.</p>
            <div className="space-y-2">
                <p className="text-sm font-medium">Lenguajes permitidos</p>
                <div className="flex flex-wrap gap-2">
                    {LENGUAJES_CODIGO.map(l => (
                        <label key={l.valor} className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm">
                            <input type="checkbox" checked={value.lenguajes_permitidos.includes(l.valor)} onChange={() => alternarLenguaje(l.valor)} className="size-4 accent-primary" />
                            {l.label}
                        </label>
                    ))}
                </div>
                {LENGUAJES_CODIGO.filter(l => value.lenguajes_permitidos.includes(l.valor)).map(l => (
                    <label key={l.valor} className="block space-y-1 text-sm">
                        <span>Código inicial de {l.label} (opcional)</span>
                        <textarea spellCheck={false} rows={4} className={AREA} value={value.codigo_inicial[l.valor] ?? ''} onChange={e => onChange({ ...value, codigo_inicial: { ...value.codigo_inicial, [l.valor]: e.target.value } })} />
                    </label>
                ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <div>
                    <h3 className="text-sm font-semibold">Casos de prueba</h3>
                    <p className="text-xs text-muted-foreground">Entre 2 y 10, con al menos uno público y uno oculto.</p>
                </div>
                <button type="button" className={BOTON} disabled={value.casos.length >= 10} onClick={() => onChange({ ...value, casos: [...value.casos, { entrada: '', salida_esperada: '', peso: 1, es_publico: false }] })}>+ Agregar caso</button>
            </div>
            {value.casos.map((c, i) => (
                <div key={i} className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold">Caso {i + 1} <span className="ml-1 text-xs font-normal text-muted-foreground">· {c.es_publico ? 'Público' : 'Oculto'}</span></h4>
                        <button type="button" className={BOTON} disabled={value.casos.length <= 2} onClick={() => onChange({ ...value, casos: value.casos.filter((_, j) => j !== i) })}>Eliminar</button>
                    </div>
                    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                        <label className="min-w-0 space-y-1 text-sm"><span>Entrada (stdin)</span><textarea className={AREA} rows={3} spellCheck={false} value={c.entrada} onChange={e => cambiarCaso(i, { entrada: e.target.value })} /></label>
                        <label className="min-w-0 space-y-1 text-sm"><span>Salida esperada (stdout)</span><textarea className={AREA} rows={3} spellCheck={false} value={c.salida_esperada} onChange={e => cambiarCaso(i, { salida_esperada: e.target.value })} /></label>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.es_publico} onChange={e => cambiarCaso(i, { es_publico: e.target.checked })} className="size-4 accent-primary" />Visible al estudiante</label>
                        <label className="flex items-center gap-2 text-sm">Peso (%)<input type="number" min={1} max={100} step={1} value={c.peso || ''} onChange={e => cambiarCaso(i, { peso: Number(e.target.value) })} className="w-20 rounded-lg border border-border bg-card p-2 text-sm" /></label>
                    </div>
                </div>
            ))}
            <div className="flex items-center justify-between text-sm"><span>Peso total de los casos</span><strong className={total === 100 ? 'text-primary' : 'text-red-600 dark:text-red-400'}>{total}% / 100%</strong></div>
            <div className="h-2 overflow-hidden rounded-full bg-border" aria-hidden="true"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(total, 100))}%` }} /></div>
            {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}
            <p className="text-xs text-muted-foreground">Los espacios y saltos de línea se conservan. Una entrada o salida vacía también es válida; las entradas no pueden repetirse.</p>
        </fieldset>
    );
}

/** Vista previa local, sin ejecución y sin mostrar los casos ocultos. */
export function VistaPreviaCodigo({ enunciado, configuracion, recursos }: { enunciado: string; configuracion: ConfiguracionCodigo; recursos?: ReactNode }) {
    const [preferido, setPreferido] = useState<LenguajeCodigo>('python3');
    const lenguaje = configuracion.lenguajes_permitidos.includes(preferido) ? preferido : configuracion.lenguajes_permitidos[0];
    const publicos = configuracion.casos.filter(c => c.es_publico);
    return (
        <section className="space-y-3 rounded-xl border border-dashed border-primary/30 bg-secondary/40 p-4 sm:p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-secondary-foreground">Vista previa para el estudiante</h2>
            <p className="whitespace-pre-wrap text-sm font-medium">{enunciado.trim() || 'El enunciado aparecerá aquí...'}</p>
            {recursos}
            <label className="block text-sm">Lenguaje
                <select value={lenguaje ?? ''} onChange={e => setPreferido(e.target.value as LenguajeCodigo)} className="mt-1 block rounded-lg border border-border bg-card p-2 text-sm">
                    {!lenguaje && <option value="">Sin lenguajes</option>}
                    {LENGUAJES_CODIGO.filter(l => configuracion.lenguajes_permitidos.includes(l.valor)).map(l => <option key={l.valor} value={l.valor}>{l.label}</option>)}
                </select>
            </label>
            <textarea readOnly rows={5} spellCheck={false} className={AREA} aria-label="Vista previa del código inicial" value={lenguaje ? configuracion.codigo_inicial[lenguaje] ?? '' : ''} placeholder="El estudiante escribirá su código aquí." />
            {publicos.map((c, i) => <div key={i} className="rounded-lg border border-border bg-card p-3 text-xs"><p className="font-semibold">Ejemplo {i+1}</p><div className="mt-2 grid gap-2 sm:grid-cols-2"><div><p className="text-muted-foreground">Entrada</p><pre className="overflow-x-auto whitespace-pre-wrap font-mono">{c.entrada || '(vacía)'}</pre></div><div><p className="text-muted-foreground">Salida esperada</p><pre className="overflow-x-auto whitespace-pre-wrap font-mono">{c.salida_esperada || '(vacía)'}</pre></div></div></div>)}
            <p className="text-xs text-muted-foreground">Solo vista previa. El editor interactivo y la ejecución se habilitarán en la siguiente etapa.</p>
        </section>
    );
}
