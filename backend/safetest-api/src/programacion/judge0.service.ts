import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { setTimeout as esperar } from 'node:timers/promises';

export interface LenguajeJudge0 {
  id: number;
  name: string;
}

interface RespuestaJudge0 {
  status: { id: number; description: string };
  stdout: string | null;
  stderr: string | null;
  compile_output: string | null;
  time: string | null;
  memory: number | null;
}

export interface ResultadoEjecucionCodigo {
  estado_id: number;
  estado: string;
  salida: string;
  errores: string;
  errores_compilacion: string;
  tiempo_segundos: string | null;
  memoria_kb: number | null;
}

@Injectable()
export class Judge0Service {
  constructor(private readonly config: ConfigService) {}

  // Solo el servidor decide qué familia de lenguajes se admite.
  async listarLenguajes(): Promise<LenguajeJudge0[]> {
    const datos = await this.solicitar<unknown>('languages');
    if (!Array.isArray(datos)) {
      throw new BadGatewayException('Catálogo de Judge0 inválido.');
    }
    return datos.filter((item): item is LenguajeJudge0 =>
      item !== null && typeof item === 'object' &&
      Number.isSafeInteger(item.id) && item.id > 0 &&
      typeof item.name === 'string' &&
      (/^Python\s*\(3(?:\.|\))/i.test(item.name) || /^C\+\+\s*\(/i.test(item.name)),
    );
  }

  // Crea un trabajo en la cola externa. Todavía no califica ni guarda respuestas.
  async crearEjecucion(lenguajeId: number, codigo: string, entrada = ''): Promise<string> {
    if (typeof codigo !== 'string' || !codigo.trim() || Buffer.byteLength(codigo, 'utf8') > 50_000) {
      throw new BadRequestException('El código debe contener entre 1 y 50000 bytes.');
    }
    if (typeof entrada !== 'string' || Buffer.byteLength(entrada, 'utf8') > 10_000) {
      throw new BadRequestException('La entrada supera los 10000 bytes.');
    }
    const lenguajes = await this.listarLenguajes();
    if (!Number.isSafeInteger(lenguajeId) || !lenguajes.some((l) => l.id === lenguajeId)) {
      throw new BadRequestException('Lenguaje no habilitado.');
    }

    const resultado = await this.solicitar<{ token?: unknown }>(
      'submissions?base64_encoded=true&wait=false',
      {
        method: 'POST',
        body: JSON.stringify({
          language_id: lenguajeId,
          source_code: Buffer.from(codigo, 'utf8').toString('base64'),
          stdin: Buffer.from(entrada, 'utf8').toString('base64'),
          cpu_time_limit: 2,
          wall_time_limit: 5,
          memory_limit: 128000,
          max_processes_and_or_threads: 16,
          max_file_size: 64,
          enable_network: false,
          number_of_runs: 1,
        }),
      },
    );
    if (typeof resultado?.token !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(resultado.token)) {
      throw new BadGatewayException('Judge0 no devolvió un token válido.');
    }
    return resultado.token;
  }

  // Consulta un trabajo ya creado. El token no debe exponerse al estudiante.
  async consultarEjecucion(token: string): Promise<ResultadoEjecucionCodigo> {
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(token)) {
      throw new BadRequestException('Token de ejecución inválido.');
    }
    const r = await this.solicitar<RespuestaJudge0>(
      `submissions/${encodeURIComponent(token)}?base64_encoded=true&fields=status,stdout,stderr,compile_output,time,memory`,
    );
    if (!Number.isSafeInteger(r?.status?.id) || typeof r.status.description !== 'string') {
      throw new BadGatewayException('Estado de ejecución inválido.');
    }
    return {
      estado_id: r.status.id,
      estado: r.status.description,
      salida: this.decodificar(r.stdout),
      errores: this.decodificar(r.stderr),
      errores_compilacion: this.decodificar(r.compile_output),
      tiempo_segundos: r.time ?? null,
      memoria_kb: r.memory ?? null,
    };
  }

  // Utilidad de prueba local; los endpoints futuros usarán trabajos persistidos.
  async esperarResultado(token: string): Promise<ResultadoEjecucionCodigo> {
    const limite = Date.now() + 30_000;
    while (Date.now() < limite) {
      const resultado = await this.consultarEjecucion(token);
      if (resultado.estado_id !== 1 && resultado.estado_id !== 2) return resultado;
      await esperar(1000);
    }
    throw new GatewayTimeoutException('Judge0 todavía no terminó la ejecución.');
  }

  private decodificar(valor: string | null | undefined): string {
    if (typeof valor !== 'string') return '';
    // No devolver salidas ilimitadas al consumidor del servicio.
    const bytes = Buffer.from(valor, 'base64');
    const texto = bytes.subarray(0, 16_000).toString('utf8');
    return bytes.length > 16_000 ? `${texto}\n[Salida truncada]` : texto;
  }

  private async solicitar<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
    const base = this.config.get<string>('JUDGE0_URL')?.trim();
    if (!base) throw new ServiceUnavailableException('JUDGE0_URL no está configurada.');
    let url: URL;
    try {
      url = new URL(base.endsWith('/') ? base : `${base}/`);
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
      if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || url.username || url.password || url.search || url.hash) {
        throw new Error('URL no admitida');
      }
    } catch {
      throw new ServiceUnavailableException('JUDGE0_URL inválida: usa HTTPS o una instancia HTTP local.');
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    const modo = this.config.get<string>('JUDGE0_AUTH_MODE') ?? 'none';
    const clave = this.config.get<string>('JUDGE0_API_KEY')?.trim();
    if (modo !== 'none' && !clave) {
      throw new ServiceUnavailableException('Falta configurar JUDGE0_API_KEY.');
    }
    if (modo === 'rapidapi' && clave) {
      if (!url.hostname.endsWith('.p.rapidapi.com')) {
        throw new ServiceUnavailableException('Host de RapidAPI no válido.');
      }
      headers['X-RapidAPI-Key'] = clave;
      headers['X-RapidAPI-Host'] = url.hostname;
    } else if (modo === 'judge0' && clave) {
      headers['X-Auth-Token'] = clave;
    } else if (modo === 'bearer' && clave) {
      headers.Authorization = `Bearer ${clave}`;
    } else if (modo !== 'none') {
      throw new ServiceUnavailableException('JUDGE0_AUTH_MODE no admitido.');
    }

    let respuesta: Response;
    try {
      respuesta = await fetch(new URL(ruta, url), {
        ...opciones,
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(8_000),
      });
    } catch {
      throw new ServiceUnavailableException('No se pudo conectar con Judge0.');
    }
    if (!respuesta.ok) {
      // No registrar claves, código ni respuestas crudas del proveedor.
      throw new BadGatewayException(`Judge0 respondió HTTP ${respuesta.status}.`);
    }
    try {
      return (await respuesta.json()) as T;
    } catch {
      throw new BadGatewayException('Judge0 devolvió una respuesta inválida.');
    }
  }
}
