export type LenguajeCodigo = 'python3' | 'cpp';
export interface SolicitudCodigo {
    lenguaje: LenguajeCodigo;
    codigo: string;
    entrada: string;
}
export interface ResultadoConsolaCodigo {
    compilador: string;
    estado: 'success' | 'error';
    salida: string;
    errores: string;
    codigo_salida: number;
    tiempo_segundos: string | null;
    memoria_kb: string | null;
    truncado: boolean;
}

export interface BorradorCodigo {
    lenguaje: LenguajeCodigo;
    codigo: string;
}
export interface EjercicioCodigoEstudiante {
    lenguajes_permitidos: LenguajeCodigo[];
    codigo_inicial: Partial<Record<LenguajeCodigo, string>>;
    casos_publicos: { orden: number; entrada: string; salida_esperada: string }[];
    borrador: (BorradorCodigo & { guardado_en: string }) | null;
}
export interface BorradorCodigoGuardado {
    examen_id: number;
    pregunta_id: number;
    letra: string;
    guardado_en: string;
}
