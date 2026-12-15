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
