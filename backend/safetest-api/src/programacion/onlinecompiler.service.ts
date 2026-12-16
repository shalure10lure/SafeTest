import {
  BadGatewayException, BadRequestException,
  Injectable, ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { LenguajeCodigo } from './configuracion-codigo';
import { CuotaCodigoException, CuotaCodigoService } from './cuota-codigo.service';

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
  private readonly usuariosActivos = new Set<string>();
  private readonly ultimaPorUsuario = new Map<string, number>();
  private inicios: number[] = [];

  constructor(private readonly config: ConfigService, private readonly cuota: CuotaCodigoService) {}

  /** Solo para pruebas de docentes. No guarda respuestas ni otorga calificaciones. */
  async probarDocente(docenteId: number, permitidos: readonly LenguajeCodigo[], valor: unknown): Promise<ResultadoConsolaCodigo> {
    if (this.config.get<string>('PROGRAMACION_PRUEBAS_DOCENTE') !== 'true') {
      throw new ServiceUnavailableException('Las pruebas de programación del docente están deshabilitadas.');
    }
    return this.probar(`docente:${docenteId}`, permitidos, valor);
  }

  async probarEstudiante(estudianteId: number, permitidos: readonly LenguajeCodigo[], valor: unknown): Promise<ResultadoConsolaCodigo> {
    if (this.config.get<string>('PROGRAMACION_PRUEBAS_ESTUDIANTE') !== 'true') {
      throw new ServiceUnavailableException('La ejecución de programación del estudiante está deshabilitada.');
    }
    return this.probar(`estudiante:${estudianteId}`, permitidos, valor);
  }

  /** Uso interno del worker. Comparte los límites de la API con las pruebas interactivas. */
  async corregirCaso(permitidos: readonly LenguajeCodigo[], valor: unknown): Promise<ResultadoConsolaCodigo> {
    if (this.config.get<string>('PROGRAMACION_CORRECCION_AUTOMATICA') !== 'true') {
      throw new ServiceUnavailableException('La corrección de programación está deshabilitada.');
    }
    return this.probar('worker:programacion', permitidos, valor);
  }

  private async probar(usuario: string, permitidos: readonly LenguajeCodigo[], valor: unknown): Promise<ResultadoConsolaCodigo> {
    if (this.config.get<string>('NODE_ENV') === 'production' &&
        this.config.get<string>('PROGRAMACION_PROVEEDOR_AUTORIZADO') !== 'true') {
      throw new ServiceUnavailableException('El proveedor externo de programación aún no está autorizado.');
    }
    const solicitud = validarSolicitudCodigo(valor, permitidos);
    const ahora = Date.now();
    this.inicios = this.inicios.filter(t => ahora - t < 60_000);
    for (const [id, tiempo] of this.ultimaPorUsuario) {
      if (ahora - tiempo >= 60_000) this.ultimaPorUsuario.delete(id);
    }
    if (this.activas >= 4 || this.usuariosActivos.has(usuario) ||
        this.inicios.length >= 20 || ahora - (this.ultimaPorUsuario.get(usuario) ?? -Infinity) < 5_000) {
      throw new CuotaCodigoException();
    }
    this.activas++;
    this.usuariosActivos.add(usuario);
    this.ultimaPorUsuario.set(usuario, ahora);
    this.inicios.push(ahora);
    let reserva: string | null = null;
    try {
      reserva = await this.cuota.reservar(usuario);
      return await this.ejecutar(solicitud);
    } finally {
      if (reserva !== null) {
        // Si PostgreSQL no responde, la reserva caduca automáticamente.
        try { await this.cuota.liberar(reserva); } catch { /* no perder un resultado válido */ }
      }
      this.activas--;
      this.usuariosActivos.delete(usuario);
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
      if (respuesta.status === 429) throw new CuotaCodigoException();
      if (!respuesta.ok) {
        throw new BadGatewayException(`El motor de programación respondió HTTP ${respuesta.status}.`);
      }
      datos = await respuesta.json();
    } catch (error) {
      if (error instanceof BadGatewayException || error instanceof CuotaCodigoException) throw error;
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
