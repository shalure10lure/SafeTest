import type { ConfiguracionCodigo, LenguajeCodigo } from './types';

export const LENGUAJES_CODIGO: { valor: LenguajeCodigo; label: string }[] = [
    { valor: 'python3', label: 'Python 3' },
    { valor: 'cpp', label: 'C++' },
];

export function configuracionCodigoInicial(): ConfiguracionCodigo {
    return {
        lenguajes_permitidos: ['python3'],
        codigo_inicial: {},
        casos: [
            { entrada: '', salida_esperada: '', peso: 50, es_publico: true },
            { entrada: '', salida_esperada: '', peso: 50, es_publico: false },
        ],
    };
}

const bytes = (valor: string) => new TextEncoder().encode(valor).length;
const textoValido = (valor: string, max: number) => !valor.includes('\0') && bytes(valor) <= max;

/** Validación de UX. La validación autoritativa sigue siendo la de NestJS. */
export function errorConfiguracionCodigo(config?: ConfiguracionCodigo): string {
    if (!config || !config.lenguajes_permitidos.length) return 'Selecciona al menos un lenguaje.';
    if (new Set(config.lenguajes_permitidos).size !== config.lenguajes_permitidos.length ||
        config.lenguajes_permitidos.some(l => !LENGUAJES_CODIGO.some(x => x.valor === l))) return 'Lenguajes no válidos.';
    for (const [lenguaje, codigo] of Object.entries(config.codigo_inicial)) {
        if (!config.lenguajes_permitidos.includes(lenguaje as LenguajeCodigo) || typeof codigo !== 'string' || !textoValido(codigo, 50_000)) return 'Código inicial inválido (máximo 50000 bytes).';
    }
    if (config.casos.length < 2 || config.casos.length > 10) return 'Agrega entre 2 y 10 casos.';
    if (!config.casos.some(c => c.es_publico) || !config.casos.some(c => !c.es_publico)) return 'Agrega al menos un caso público y uno oculto.';
    const entradas = new Set<string>();
    for (const [i, caso] of config.casos.entries()) {
        if (!textoValido(caso.entrada, 10_000) || !textoValido(caso.salida_esperada, 10_000)) return `Caso ${i+1}: entrada o salida inválida (máximo 10000 bytes).`;
        if (entradas.has(caso.entrada)) return `Caso ${i+1}: la entrada está repetida.`;
        entradas.add(caso.entrada);
        if (!Number.isInteger(caso.peso) || caso.peso < 1 || caso.peso > 100) return `Caso ${i+1}: peso entero entre 1 y 100.`;
    }
    if (config.casos.reduce((s,c) => s+c.peso,0) !== 100) return 'Los pesos deben sumar exactamente 100%.';
    return '';
}
