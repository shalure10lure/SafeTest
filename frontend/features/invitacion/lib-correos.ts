/**
 * Utilidades puras para invitar estudiantes en grupo.
 * Aceptan texto pegado desde Excel (una columna), CSV o correos separados
 * por coma, punto y coma, espacio o salto de línea.
 */

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface CorreosAnalizados {
    /** Correos válidos, en minúsculas y sin repetir. */
    validos: string[];
    /** Textos que no parecen un correo (para avisar al docente). */
    invalidos: string[];
    /** Cuántos correos venían repetidos dentro del texto. */
    repetidos: number;
}

export function analizarCorreos(texto: string): CorreosAnalizados {
    const piezas = texto
        .split(/[\s,;]+/)
        // Excel y Gmail a veces dejan «Nombre <correo@x.com>»
        .map((pieza) => pieza.replace(/^[<"']+|[>"']+$/g, '').trim())
        .filter(Boolean);

    const validos: string[] = [];
    const invalidos: string[] = [];
    const vistos = new Set<string>();
    let repetidos = 0;

    for (const pieza of piezas) {
        const correo = pieza.toLowerCase();
        if (!CORREO.test(correo) || correo.length > 150) {
            // Evita avisar de encabezados como «correo» o «email» de una columna pegada.
            if (!/^(correo|email|e-mail|correo_institucional)$/i.test(pieza)) {
                invalidos.push(pieza);
            }
            continue;
        }
        if (vistos.has(correo)) {
            repetidos += 1;
            continue;
        }
        vistos.add(correo);
        validos.push(correo);
    }

    return { validos, invalidos, repetidos };
}
