import type { ReactNode } from 'react';

/**
 * Renderizador Markdown mínimo y seguro para instrucciones y rúbricas.
 * - No usa dangerouslySetInnerHTML: todo se construye con elementos de React, así que el HTML se muestra como texto.
 * - Solo enlaza http(s) y mailto.
 * - No modifica el contenido guardado: solo limpia los escapes (`\#`, `\*`, `\|`, `\-`…) al mostrarlo.
 * Soporta encabezados, listas ordenadas y desordenadas (con anidación), negritas, cursivas, código,
 * citas, tablas y saltos de línea. El texto plano sin marcas se ve igual que antes.
 */

const ESCAPES = /\\([\\`*_{}[\]()#+\-.!|>~])/g;

/** Quita los escapes de Markdown; se repite para cubrir dobles escapes (`\\#`). */
export function limpiarEscapes(texto: string): string {
    let actual = texto;
    for (let i = 0; i < 3; i += 1) {
        const siguiente = actual.replace(ESCAPES, '$1');
        if (siguiente === actual) break;
        actual = siguiente;
    }
    return actual;
}

const LINEA_LISTA = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
const LINEA_TABLA_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const LINEA_ENCABEZADO = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const LINEA_REGLA = /^\s*([-*_])(\s*\1){2,}\s*$/;

type Bloque =
    | { tipo: 'encabezado'; nivel: number; texto: string }
    | { tipo: 'parrafo'; lineas: string[] }
    | { tipo: 'cita'; lineas: string[] }
    | { tipo: 'codigo'; lineas: string[] }
    | { tipo: 'regla' }
    | { tipo: 'lista'; ordenada: boolean; items: ItemLista[] }
    | { tipo: 'tabla'; cabecera: string[]; alineacion: ('left' | 'center' | 'right' | undefined)[]; filas: string[][] };

interface ItemLista {
    lineas: string[];
    hijos: { ordenada: boolean; items: ItemLista[] } | null;
}

function celdas(linea: string): string[] {
    let texto = linea.trim();
    if (texto.startsWith('|')) texto = texto.slice(1);
    if (texto.endsWith('|') && !texto.endsWith('\\|')) texto = texto.slice(0, -1);
    return texto.split(/(?<!\\)\|/).map((c) => c.trim());
}

function esInicioTabla(lineas: string[], i: number): boolean {
    return lineas[i].includes('|') && i + 1 < lineas.length && LINEA_TABLA_SEP.test(lineas[i + 1]) && lineas[i + 1].includes('-');
}

function sangria(texto: string): number {
    return texto.replace(/\t/g, '    ').length;
}

function leerLista(lineas: string[], inicio: number): { bloque: Extract<Bloque, { tipo: 'lista' }>; siguiente: number } {
    const primera = LINEA_LISTA.exec(lineas[inicio]) as RegExpExecArray;
    const base = sangria(primera[1]);
    const ordenada = /\d/.test(primera[2]);
    const items: ItemLista[] = [];
    let i = inicio;
    while (i < lineas.length) {
        const m = LINEA_LISTA.exec(lineas[i]);
        if (!m) {
            // Continuación del elemento anterior (línea con sangría, sin viñeta).
            if (lineas[i].trim() && sangria(lineas[i]) > base && items.length) {
                items[items.length - 1].lineas.push(lineas[i].trim());
                i += 1;
                continue;
            }
            break;
        }
        const nivel = sangria(m[1]);
        if (nivel < base) break;
        if (nivel > base) {
            if (!items.length) break;
            const anidada = leerLista(lineas, i);
            const actual = items[items.length - 1];
            actual.hijos = { ordenada: anidada.bloque.ordenada, items: anidada.bloque.items };
            i = anidada.siguiente;
            continue;
        }
        if (/\d/.test(m[2]) !== ordenada) break;
        items.push({ lineas: [m[3]], hijos: null });
        i += 1;
    }
    return { bloque: { tipo: 'lista', ordenada, items }, siguiente: i };
}

export function analizar(texto: string): Bloque[] {
    const lineas = limpiarEscapes(texto.replace(/\r\n?/g, '\n')).split('\n');
    const bloques: Bloque[] = [];
    let i = 0;
    while (i < lineas.length) {
        const linea = lineas[i];
        if (!linea.trim()) {
            i += 1;
            continue;
        }
        if (/^\s*```/.test(linea)) {
            const cuerpo: string[] = [];
            i += 1;
            while (i < lineas.length && !/^\s*```/.test(lineas[i])) {
                cuerpo.push(lineas[i]);
                i += 1;
            }
            i += 1;
            bloques.push({ tipo: 'codigo', lineas: cuerpo });
            continue;
        }
        const enc = LINEA_ENCABEZADO.exec(linea.trim());
        if (enc) {
            bloques.push({ tipo: 'encabezado', nivel: enc[1].length, texto: enc[2] });
            i += 1;
            continue;
        }
        if (LINEA_REGLA.test(linea)) {
            bloques.push({ tipo: 'regla' });
            i += 1;
            continue;
        }
        if (esInicioTabla(lineas, i)) {
            const cabecera = celdas(lineas[i]);
            const alineacion = celdas(lineas[i + 1]).map((c) => {
                const izq = c.startsWith(':');
                const der = c.endsWith(':');
                if (izq && der) return 'center' as const;
                if (der) return 'right' as const;
                if (izq) return 'left' as const;
                return undefined;
            });
            const filas: string[][] = [];
            i += 2;
            while (i < lineas.length && lineas[i].trim() && lineas[i].includes('|')) {
                filas.push(celdas(lineas[i]));
                i += 1;
            }
            bloques.push({ tipo: 'tabla', cabecera, alineacion, filas });
            continue;
        }
        if (LINEA_LISTA.test(linea)) {
            const { bloque, siguiente } = leerLista(lineas, i);
            bloques.push(bloque);
            i = siguiente;
            continue;
        }
        if (/^\s*>/.test(linea)) {
            const cita: string[] = [];
            while (i < lineas.length && /^\s*>/.test(lineas[i])) {
                cita.push(lineas[i].replace(/^\s*>\s?/, ''));
                i += 1;
            }
            bloques.push({ tipo: 'cita', lineas: cita });
            continue;
        }
        const parrafo: string[] = [];
        while (
            i < lineas.length &&
            lineas[i].trim() &&
            !/^\s*```/.test(lineas[i]) &&
            !LINEA_ENCABEZADO.test(lineas[i].trim()) &&
            !LINEA_LISTA.test(lineas[i]) &&
            !/^\s*>/.test(lineas[i]) &&
            !esInicioTabla(lineas, i)
        ) {
            parrafo.push(lineas[i].trim());
            i += 1;
        }
        bloques.push({ tipo: 'parrafo', lineas: parrafo });
    }
    return bloques;
}

const INLINE =
    /(\*\*|__)(?=\S)([\s\S]+?)(?<=\S)\1|(?<![\w*])\*(?=[^\s*])([^*\n]+?)(?<=[^\s*])\*(?![\w*])|(?<![\w_])_(?=[^\s_])([^_\n]+?)(?<=[^\s_])_(?![\w_])|`([^`\n]+)`|\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/g;

function enLinea(texto: string, clave: string): ReactNode[] {
    const nodos: ReactNode[] = [];
    let ultimo = 0;
    let n = 0;
    for (const m of texto.matchAll(INLINE)) {
        const indice = m.index ?? 0;
        if (indice > ultimo) nodos.push(texto.slice(ultimo, indice));
        const k = `${clave}-${n++}`;
        if (m[2] !== undefined) nodos.push(<strong key={k}>{enLinea(m[2], k)}</strong>);
        else if (m[3] !== undefined) nodos.push(<em key={k}>{enLinea(m[3], k)}</em>);
        else if (m[4] !== undefined) nodos.push(<em key={k}>{enLinea(m[4], k)}</em>);
        else if (m[5] !== undefined) {
            nodos.push(
                <code key={k} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
                    {m[5]}
                </code>,
            );
        } else if (m[6] !== undefined) {
            nodos.push(
                <a key={k} href={m[7]} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
                    {m[6]}
                </a>,
            );
        }
        ultimo = indice + m[0].length;
    }
    if (ultimo < texto.length) nodos.push(texto.slice(ultimo));
    return nodos;
}

function conSaltos(lineas: string[], clave: string): ReactNode[] {
    return lineas.flatMap((linea, i) => {
        const partes = enLinea(linea, `${clave}-${i}`);
        return i === 0 ? partes : [<br key={`${clave}-br-${i}`} />, ...partes];
    });
}

const TAMANO_ENCABEZADO: Record<number, string> = {
    1: 'text-base font-semibold',
    2: 'text-[0.95rem] font-semibold',
    3: 'text-sm font-semibold',
    4: 'text-sm font-semibold',
    5: 'text-sm font-medium',
    6: 'text-sm font-medium',
};

function Lista({ ordenada, items, clave }: { ordenada: boolean; items: ItemLista[]; clave: string }) {
    const Etiqueta = ordenada ? 'ol' : 'ul';
    return (
        <Etiqueta className={`space-y-1 pl-5 ${ordenada ? 'list-decimal' : 'list-disc'}`}>
            {items.map((item, i) => (
                <li key={`${clave}-${i}`}>
                    {conSaltos(item.lineas, `${clave}-${i}`)}
                    {item.hijos && <Lista ordenada={item.hijos.ordenada} items={item.hijos.items} clave={`${clave}-${i}h`} />}
                </li>
            ))}
        </Etiqueta>
    );
}

function BloqueVista({ bloque, clave }: { bloque: Bloque; clave: string }) {
    switch (bloque.tipo) {
        case 'encabezado': {
            const Etiqueta = `h${Math.min(bloque.nivel + 2, 6)}` as 'h3' | 'h4' | 'h5' | 'h6';
            return <Etiqueta className={`${TAMANO_ENCABEZADO[bloque.nivel]} pt-1 text-foreground`}>{enLinea(bloque.texto, clave)}</Etiqueta>;
        }
        case 'parrafo':
            return <p>{conSaltos(bloque.lineas, clave)}</p>;
        case 'cita':
            return <blockquote className="border-l-2 border-border pl-3 text-muted-foreground">{conSaltos(bloque.lineas, clave)}</blockquote>;
        case 'codigo':
            return <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs">{bloque.lineas.join('\n')}</pre>;
        case 'regla':
            return <hr className="border-border" />;
        case 'lista':
            return <Lista ordenada={bloque.ordenada} items={bloque.items} clave={clave} />;
        case 'tabla':
            return (
                <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead className="bg-muted/60">
                            <tr>
                                {bloque.cabecera.map((c, i) => (
                                    <th key={`${clave}-h${i}`} scope="col" style={{ textAlign: bloque.alineacion[i] }} className="border border-border px-2 py-1.5 font-semibold">
                                        {enLinea(c, `${clave}-h${i}`)}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {bloque.filas.map((fila, r) => (
                                <tr key={`${clave}-r${r}`}>
                                    {bloque.cabecera.map((_, c) => (
                                        <td key={`${clave}-r${r}c${c}`} style={{ textAlign: bloque.alineacion[c] }} className="border border-border px-2 py-1.5 align-top">
                                            {enLinea(fila[c] ?? '', `${clave}-r${r}c${c}`)}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            );
    }
}

/** Muestra instrucciones o rúbricas con formato; el texto almacenado no se modifica. */
export default function TextoMarkdown({ texto, className = '' }: { texto: string | null | undefined; className?: string }) {
    if (!texto || !texto.trim()) return null;
    const bloques = analizar(texto);
    return (
        <div className={`space-y-2 break-words text-sm ${className}`.trim()} data-testid="texto-markdown">
            {bloques.map((bloque, i) => (
                <BloqueVista key={`b${i}`} bloque={bloque} clave={`b${i}`} />
            ))}
        </div>
    );
}
