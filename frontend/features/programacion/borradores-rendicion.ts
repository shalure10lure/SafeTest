import type { BorradorCodigo, EjercicioCodigoEstudiante } from './types';

export interface EstadoBorrador {
    ejercicio?: EjercicioCodigoEstudiante;
    borrador?: BorradorCodigo;
    cargando: boolean;
    guardando: boolean;
    sucio: boolean;
    /** Solo el código no vacío confirmado en PostgreSQL cuenta como respuesta. */
    respondido?: boolean;
    error?: string;
}
const iguales = (a?: BorradorCodigo, b?: BorradorCodigo) =>
    !!a && !!b && a.lenguaje === b.lenguaje && a.codigo === b.codigo;

/** Un almacén por rendición, no por componente de pregunta. Sin localStorage. */
export class BorradoresRendicion {
    private estados: Readonly<Record<string, EstadoBorrador>> = {};
    private escuchas = new Set<() => void>();
    private pendientes = new Map<string, Promise<void>>();
    private confirmados = new Map<string, BorradorCodigo>();
    constructor(
        private readonly leer: (clave: string) => Promise<EjercicioCodigoEstudiante>,
        private readonly guardar: (clave: string, borrador: BorradorCodigo) => Promise<unknown>,
        private readonly mensaje: (error: unknown) => string,
    ) {}
    getSnapshot = () => this.estados;
    subscribe = (escucha: () => void) => {
        this.escuchas.add(escucha);
        return () => { this.escuchas.delete(escucha); };
    };
    private actualizar(clave: string, estado: EstadoBorrador) {
        this.estados = { ...this.estados, [clave]: estado };
        this.escuchas.forEach(fn => fn());
    }
    async cargar(clave: string) {
        if (this.estados[clave]?.ejercicio || this.estados[clave]?.cargando) return;
        this.actualizar(clave, { cargando: true, guardando: false, sucio: false });
        try {
            const ejercicio = await this.leer(clave);
            const lenguaje = ejercicio.borrador?.lenguaje ?? ejercicio.lenguajes_permitidos[0];
            if (!lenguaje || !ejercicio.lenguajes_permitidos.includes(lenguaje)) throw new Error('Lenguaje no disponible.');
            const borrador = { lenguaje, codigo: ejercicio.borrador?.codigo ?? ejercicio.codigo_inicial[lenguaje] ?? '' };
            this.confirmados.set(clave, borrador);
            this.actualizar(clave, { ejercicio, borrador, cargando: false, guardando: false, sucio: false, respondido: Boolean(ejercicio.borrador?.codigo.trim()) });
        } catch (error) {
            this.actualizar(clave, { cargando: false, guardando: false, sucio: false, error: this.mensaje(error) });
        }
    }
    cambiar(clave: string, borrador: BorradorCodigo) {
        const actual = this.estados[clave];
        if (!actual?.ejercicio || iguales(actual.borrador, borrador)) return;
        this.actualizar(clave, { ...actual, borrador: { ...borrador }, sucio: true, error: undefined });
        void this.reintentar(clave);
    }
    reintentar(clave: string): Promise<void> {
        const enCurso = this.pendientes.get(clave);
        if (enCurso) return enCurso;
        const actual = this.estados[clave];
        if (!actual?.borrador || !actual.sucio) return Promise.resolve();
        // Promise.resolve difiere el inicio hasta registrar la cola.
        const promesa = Promise.resolve().then(async () => {
            for (;;) {
                const estado = this.estados[clave];
                const envio = estado.borrador!;
                if (iguales(envio, this.confirmados.get(clave))) {
                    this.actualizar(clave, { ...estado, guardando: false, sucio: false, error: undefined });
                    return;
                }
                this.actualizar(clave, { ...estado, guardando: true, error: undefined });
                try {
                    await this.guardar(clave, envio);
                    this.confirmados.set(clave, envio);
                    this.actualizar(clave, { ...this.estados[clave], respondido: Boolean(envio.codigo.trim()) });
                } catch (error) {
                    // Un timeout puede ocurrir después del commit remoto. No asumir que la última versión sigue vigente.
                    this.confirmados.delete(clave);
                    this.actualizar(clave, { ...this.estados[clave], guardando: false, sucio: true, error: this.mensaje(error) });
                    return;
                }
                // Si hubo más teclas durante el PATCH, enviar solo la versión más reciente.
            }
        }).finally(() => {
            this.pendientes.delete(clave);
            // Un cambio síncrono posterior a la última actualización no debe quedar huérfano.
            if (this.estados[clave]?.sucio && !this.estados[clave]?.error) void this.reintentar(clave);
        });
        this.pendientes.set(clave, promesa);
        return promesa;
    }
    async esperar() {
        while (this.pendientes.size) await Promise.allSettled([...this.pendientes.values()]);
        return Object.keys(this.estados).filter(clave => this.estados[clave].sucio);
    }
}
