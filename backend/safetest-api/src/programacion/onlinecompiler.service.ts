import {
  BadGatewayException, BadRequestException, HttpException,
  Injectable, ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { LenguajeCodigo } from './configuracion-codigo';

const COMPILADORES: Record<LenguajeCodigo, string> = {
  python3: 'python-3.14',
  cpp: 'g++-15',
};
const URL = 'https://api.onlinecompiler.io/api/run-code-sync/';
const TIEMPO = 2;
const MEMORIA = 128;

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
function objeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}
export function validarSolicitudCodigo(valor: unknown, permitidos: readonly LenguajeCodigo[]): SolicitudCodigo {
  if (!objeto(valor)) throw new BadRequestException('Solicitud de código inválida.');
  const { lenguaje, codigo, entrada } = valor;
  if ((lenguaje !== 'python3' && lenguaje !== 'cpp') || !permitidos.includes(lenguaje)) {
    throw new BadRequestException('El lenguaje no está permitido en este ejercicio.');
  }
  if (typeof codigo !== 'string' || !codigo.trim() || codigo.includes('\0') || Buffer.byteLength(codigo, 'utf8') > 50_000) {
    throw new BadRequestException('Escribe código válido de hasta 50000 bytes.');
  }
  if (typeof entrada !== 'string' || entrada.includes('\0') || Buffer.byteLength(entrada, 'utf8') > 10_000) {
    throw new BadRequestException('La entrada debe contener hasta 10000 bytes.');
  }
  return { lenguaje, codigo, entrada };
}

@Injectable()
export class OnlineCompilerService {
  private activas = 0;
  private readonly docentesActivos = new Set<number>();
  private readonly ultimaPorDocente = new Map<number, number>();
  private inicios: number[] = [];

  constructor(private readonly config: ConfigService) {}

  /** Solo para pruebas de docentes. No guarda respuestas ni otorga calificaciones. */
  async probarDocente(docenteId: number, permitidos: readonly LenguajeCodigo[], valor: unknown): Promise<ResultadoConsolaCodigo> {
    if (this.config.get<string>('PROGRAMACION_PRUEBAS_DOCENTE') !== 'true') {
      throw new ServiceUnavailableException('Las pruebas de programación del docente están deshabilitadas.');
    }
    const solicitud = validarSolicitudCodigo(valor, permitidos);
    const ahora = Date.now();
    this.inicios = this.inicios.filter(t => ahora - t < 60_000);
    for (const [id, tiempo] of this.ultimaPorDocente) {
      if (ahora - tiempo >= 60_000) this.ultimaPorDocente.delete(id);
    }
    if (this.activas >= 4 || this.docentesActivos.has(docenteId) ||
        this.inicios.length >= 20 || ahora - (this.ultimaPorDocente.get(docenteId) ?? -Infinity) < 5_000) {
      throw new HttpException('Demasiadas ejecuciones. Intenta de nuevo en unos segundos.', 429);
    }
    this.activas++;
    this.docentesActivos.add(docenteId);
    this.ultimaPorDocente.set(docenteId, ahora);
    this.inicios.push(ahora);
    try {
      return await this.ejecutar(solicitud);
    } finally {
      this.activas--;
      this.docentesActivos.delete(docenteId);
    }
  }

  private async ejecutar(solicitud: SolicitudCodigo): Promise<ResultadoConsolaCodigo> {
    // La clave queda siempre en el servidor y se envía únicamente al host fijo.
    const clave = this.config.get<string>('ONLINECOMPILER_API_KEY')?.trim()
      || this.config.get<string>('JUDGE0_API_KEY')?.trim();
    if (!clave) throw new ServiceUnavailableException('Falta la API Key de OnlineCompiler.');
    const compilador = COMPILADORES[solicitud.lenguaje];
    let datos: unknown;
    try {
      const respuesta = await fetch(URL, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(35_000),
        headers: { Authorization: clave, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ compiler: compilador, code: solicitud.codigo,
          input: solicitud.entrada, time_limit: TIEMPO, memory_limit: MEMORIA }),
      });
      if (!respuesta.ok) {
        throw new BadGatewayException(`El motor de programación respondió HTTP ${respuesta.status}.`);
      }
      datos = await respuesta.json();
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      throw new ServiceUnavailableException('No se pudo obtener el resultado del motor de programación.');
    }
    if (!objeto(datos) || (datos.status !== 'success' && datos.status !== 'error') ||
        typeof datos.output !== 'string' || typeof datos.error !== 'string' ||
        typeof datos.exit_code !== 'number' || !Number.isInteger(datos.exit_code) ||
        typeof datos.truncated !== 'boolean' || (datos.status === 'success' && datos.exit_code !== 0)) {
      throw new BadGatewayException('El motor devolvió un resultado inválido.');
    }
    // No reenviar archivos, datos crudos, credenciales ni contenido HTML.
    const salida = Buffer.from(datos.output, 'utf8');
    const errores = Buffer.from(datos.error, 'utf8');
    return {
      compilador, estado: datos.status,
      salida: salida.subarray(0, 16_000).toString('utf8'),
      errores: errores.subarray(0, 16_000).toString('utf8'),
      codigo_salida: datos.exit_code,
      tiempo_segundos: typeof datos.time === 'string' && /^\d+(?:\.\d+)?$/.test(datos.time) ? datos.time : null,
      memoria_kb: typeof datos.memory === 'string' && /^\d+(?:\.\d+)?$/.test(datos.memory) ? datos.memory : null,
      truncado: datos.truncated || salida.length > 16_000 || errores.length > 16_000,
    };
  }
}
