'use client';

import { useMemo } from 'react';

import { cn } from '@/lib/utils';

import { latexAHtml } from './FormulaRenderizada';

// ─────────────────────────────────────────────────────────────────────────────
// Texto con fórmulas.
// Las explicaciones y soluciones de referencia traen expresiones matemáticas en
// LaTeX entre signos de dólar ($\frac{1}{2}$) o con \( ... \) / \[ ... \]. Aquí
// se dibujan como fórmulas de verdad; el resto del texto queda tal cual.
//
// Un "$" solo cuenta como apertura si va pegado al contenido y el cierre no va
// seguido de un dígito, así "cuesta $5 y $10" no se confunde con una fórmula.
// ─────────────────────────────────────────────────────────────────────────────

const PATRON =
    /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$(?!\s)([^$\n]*?[^\s$])\$(?!\d)/g;

export type ParteTexto =
    | { tipo: 'texto'; contenido: string }
    | { tipo: 'formula'; contenido: string; enLinea: boolean };

/** Divide un texto en trozos de texto normal y fórmulas. */
export function partirTexto(texto: string): ParteTexto[] {
    const partes: ParteTexto[] = [];
    let ultimo = 0;

    for (const coincidencia of texto.matchAll(PATRON)) {
        const inicio = coincidencia.index ?? 0;

        if (inicio > ultimo) {
            partes.push({ tipo: 'texto', contenido: texto.slice(ultimo, inicio) });
        }

        const enBloque = coincidencia[1] !== undefined || coincidencia[2] !== undefined;
        const latex =
            coincidencia[1] ?? coincidencia[2] ?? coincidencia[3] ?? coincidencia[4] ?? '';

        partes.push({ tipo: 'formula', contenido: latex.trim(), enLinea: !enBloque });
        ultimo = inicio + coincidencia[0].length;
    }

    if (ultimo < texto.length) {
        partes.push({ tipo: 'texto', contenido: texto.slice(ultimo) });
    }

    return partes;
}

interface TextoConFormulasProps {
    texto: string;
    className?: string;
}

/** Muestra un texto dibujando como fórmulas las expresiones LaTeX que contiene. */
export default function TextoConFormulas({ texto, className }: TextoConFormulasProps) {
    const partes = useMemo(() => partirTexto(texto), [texto]);

    return (
        <span className={cn('whitespace-pre-wrap break-words', className)}>
            {partes.map((parte, indice) =>
                parte.tipo === 'texto' ? (
                    <span key={indice}>{parte.contenido}</span>
                ) : (
                    <span
                        key={indice}
                        className={parte.enLinea ? undefined : 'my-2 block max-w-full overflow-x-auto'}
                        dangerouslySetInnerHTML={{
                            __html: latexAHtml(parte.contenido, parte.enLinea),
                        }}
                    />
                ),
            )}
        </span>
    );
}
