'use client';

import { FORM_INPUT, FORM_SECONDARY, FORM_PRIMARY } from '@/components/ui/form-styles';
import { useState, type FormEvent } from 'react';
import { ClipboardPaste, Plus, Trash2 } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { describirError, erroresPorFila } from '@/lib/mensajes';
import { filaNueva } from '@/features/configuracion-academica/hooks/useAsistentePeriodo';
import type { ErroresFilas, FilaMateriaNueva } from '@/features/configuracion-academica/types';
import {
    filaVacia,
    parsearListaMaterias,
    sugerirCodigo,
    validarMaterias,
} from '@/features/configuracion-academica/utils';

import { materiasService } from '../services/materias.service';

interface Props {
    /** Se llama con la cantidad de materias creadas cuando todo salió bien. */
    onGuardado: (cantidad: number) => void;
    onCancelar: () => void;
}

const INPUT = FORM_INPUT;
const BOTON_SECUNDARIO = FORM_SECONDARY;

/**
 * Crea VARIAS materias con un solo formulario (antes era una por pantalla).
 * Si el servidor marca una fila (ej. código repetido), se pinta en rojo
 * y no se guarda ninguna hasta corregirla.
 */
export function MateriasLoteForm({ onGuardado, onCancelar }: Props) {
    // Empieza con 3 filas vacías para que se vea que se pueden agregar varias
    const [filas, setFilas] = useState<FilaMateriaNueva[]>([
        filaNueva(),
        filaNueva(),
        filaNueva(),
    ]);
    const [errores, setErrores] = useState<ErroresFilas>({});
    const [errorGeneral, setErrorGeneral] = useState<{ titulo: string; detalle: string } | null>(null);
    const [guardando, setGuardando] = useState(false);
    const [mostrarPegar, setMostrarPegar] = useState(false);
    const [textoPegado, setTextoPegado] = useState('');

    const codigosUsados = filas.map((f) => f.codigo).filter(Boolean);

    function cambiarFila(clave: string, cambio: Partial<FilaMateriaNueva>) {
        setFilas((actuales) =>
            actuales.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)),
        );
        // Al editar una fila, se limpia el error que tenía marcado
        setErrores((actuales) => {
            const copia = { ...actuales };
            delete copia[clave];
            return copia;
        });
    }

    function sugerirAlSalir(fila: FilaMateriaNueva) {
        if (fila.codigo.trim() || !fila.nombre.trim()) return;
        cambiarFila(fila.clave, { codigo: sugerirCodigo(fila.nombre, codigosUsados) });
    }

    function agregarPegadas() {
        const nuevas = parsearListaMaterias(textoPegado, codigosUsados).map((f) =>
            filaNueva(f.nombre, f.codigo),
        );
        if (nuevas.length === 0) return;

        setFilas((actuales) => [...actuales.filter((f) => !filaVacia(f)), ...nuevas]);
        setTextoPegado('');
        setMostrarPegar(false);
    }

    async function guardar(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setErrorGeneral(null);

        const llenas = filas.filter((f) => !filaVacia(f));
        const { general, filas: erroresLocales } = validarMaterias([], llenas, []);
        // validarMaterias avisa "agrega al menos una" si no hay ninguna
        setErrores(erroresLocales);
        if (general) {
            setErrorGeneral({ titulo: 'No se pudo guardar', detalle: general });
            return;
        }

        try {
            setGuardando(true);
            const creadas = await materiasService.createLote({
                materias: llenas.map((f) => ({
                    nombre: f.nombre.trim(),
                    codigo: f.codigo.trim().toUpperCase(),
                })),
            });
            onGuardado(creadas.length);
        } catch (fallo) {
            // El servidor puede marcar filas concretas (código repetido, etc.)
            const delServidor = erroresPorFila(fallo);
            if (delServidor.length > 0) {
                const porClave: ErroresFilas = {};
                for (const item of delServidor) {
                    const clave = llenas[item.indice]?.clave;
                    if (clave) porClave[clave] = { ...porClave[clave], [item.campo]: item.mensaje };
                }
                setErrores(porClave);
            }
            const { titulo, detalle } = describirError(fallo, 'No se pudieron crear las materias');
            setErrorGeneral({ titulo, detalle });
        } finally {
            setGuardando(false);
        }
    }

    const llenasCount = filas.filter((f) => !filaVacia(f)).length;

    return (
        <form
            onSubmit={guardar}
            className="@container w-full min-w-0 max-w-3xl space-y-5 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6"
        >
            <div>
                <h2 className="font-semibold">Datos de las materias</h2>
                <p className="text-sm text-muted-foreground">
                    Agrega todas las que necesites y guárdalas juntas. Las materias quedan
                    asociadas únicamente a tu cuenta.
                </p>
            </div>

            {errorGeneral && (
                <Alerta tono="error" titulo={errorGeneral.titulo} onCerrar={() => setErrorGeneral(null)}>
                    {errorGeneral.detalle}
                </Alerta>
            )}

            <div className="flex justify-end">
                <button
                    type="button"
                    onClick={() => setMostrarPegar((v) => !v)}
                    aria-expanded={mostrarPegar}
                    className={BOTON_SECUNDARIO}
                >
                    <ClipboardPaste className="size-3.5" aria-hidden="true" />
                    Pegar varias a la vez
                </button>
            </div>

            {mostrarPegar && (
                <div className="space-y-2 rounded-lg border border-border bg-muted p-3">
                    <label htmlFor="pegar-lote" className="text-xs text-muted-foreground">
                        Una materia por línea: <strong>Nombre; CÓDIGO</strong> (el código es
                        opcional). Puedes pegar desde Excel.
                    </label>
                    <textarea
                        id="pegar-lote"
                        rows={4}
                        value={textoPegado}
                        onChange={(e) => setTextoPegado(e.target.value)}
                        placeholder={'Cálculo I; MAT101\nInvestigación Operativa; IO'}
                        className={`${INPUT} border-input font-mono text-xs`}
                    />
                    <button
                        type="button"
                        onClick={agregarPegadas}
                        disabled={!textoPegado.trim()}
                        className={FORM_PRIMARY}
                    >
                        Agregar a la lista
                    </button>
                </div>
            )}

            <ul className="space-y-3">
                {filas.map((fila, indice) => {
                    const error = errores[fila.clave];

                    return (
                        <li
                            key={fila.clave}
                            className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-xl border border-border bg-muted/30 p-3 @min-[520px]:grid-cols-[minmax(0,1fr)_9rem_auto] @min-[520px]:items-start"
                        >
                            <div>
                                <input
                                    aria-label={`Nombre de la materia ${indice + 1}`}
                                    placeholder="Nombre de la materia"
                                    value={fila.nombre}
                                    onChange={(e) => cambiarFila(fila.clave, { nombre: e.target.value })}
                                    onBlur={() => sugerirAlSalir(fila)}
                                    aria-invalid={!!error?.nombre}
                                    className={`${INPUT} ${error?.nombre ? 'border-red-400' : 'border-input'}`}
                                />
                                {error?.nombre && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error.nombre}</p>}
                            </div>

                            <div className="col-start-1 row-start-2 @min-[520px]:col-start-auto @min-[520px]:row-start-auto">
                                <input
                                    aria-label={`Código de la materia ${indice + 1}`}
                                    placeholder="Código"
                                    value={fila.codigo}
                                    onChange={(e) => cambiarFila(fila.clave, { codigo: e.target.value })}
                                    aria-invalid={!!error?.codigo}
                                    className={`${INPUT} font-mono uppercase ${error?.codigo ? 'border-red-400' : 'border-input'}`}
                                />
                                {error?.codigo && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error.codigo}</p>}
                            </div>

                            <button
                                type="button"
                                onClick={() => setFilas((actuales) => actuales.filter((f) => f.clave !== fila.clave))}
                                disabled={filas.length === 1}
                                aria-label={`Quitar la materia ${indice + 1}`}
                                className="col-start-2 row-start-1 inline-flex size-11 items-center justify-center rounded-lg border border-input @min-[520px]:col-start-auto text-muted-foreground hover:bg-red-50 hover:text-red-600 disabled:opacity-40 @min-[520px]:row-start-auto"
                            >
                                <Trash2 className="size-4" aria-hidden="true" />
                            </button>
                        </li>
                    );
                })}
            </ul>

            <button
                type="button"
                onClick={() => setFilas((actuales) => [...actuales, filaNueva()])}
                className={BOTON_SECUNDARIO}
            >
                <Plus className="size-3.5" aria-hidden="true" />
                Agregar otra materia
            </button>

            <div className="flex flex-col-reverse gap-2 border-t pt-4 @min-[480px]:flex-row @min-[480px]:items-center @min-[480px]:justify-end">
                <button
                    type="button"
                    onClick={onCancelar}
                    disabled={guardando}
                    className={FORM_SECONDARY}
                >
                    Cancelar
                </button>
                <button
                    type="submit"
                    disabled={guardando || llenasCount === 0}
                    className={FORM_PRIMARY}
                >
                    {guardando
                        ? 'Guardando...'
                        : llenasCount > 1
                          ? `Guardar ${llenasCount} materias`
                          : 'Guardar materia'}
                </button>
            </div>
        </form>
    );
}


