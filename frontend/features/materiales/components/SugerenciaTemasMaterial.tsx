'use client';

import { useState } from 'react';
import { Plus, Sparkles, X } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card, CardHeader } from '@/components/ui/Card';
import { useToast } from '@/components/ui/ToastProvider';
import { temasService } from '@/features/temas/services/temas.service';
import { describirError } from '@/lib/mensajes';

import { materialesService } from '../services/materiales.service';
import type { Material } from '../types';

// Largo máximo del nombre de un tema (igual que en la base de datos).
const MAX_NOMBRE = 150;

// Un tema de la lista que el docente está revisando.
interface TemaRevision {
    // Identificador local (solo para la lista en pantalla).
    clave: number;
    nombre: string;
    // La materia ya lo tiene: no se puede volver a guardar.
    yaExiste: boolean;
    // El docente decidió guardarlo.
    seleccionado: boolean;
    // Error al guardarlo (si falló).
    error?: string;
}

// Quita tildes y mayúsculas para detectar repetidos.
const normalizar = (texto: string) =>
    texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();

/**
 * Tarjeta del detalle de un material: la IA propone temas a partir de su
 * contenido y el docente los revisa (edita, quita, agrega) ANTES de guardar.
 * No se guarda nada sin confirmación.
 */
export default function SugerenciaTemasMaterial({ material }: { material: Material }) {
    const toast = useToast();
    const [cargando, setCargando] = useState(false);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState('');
    // null = todavía no se pidieron sugerencias.
    const [temas, setTemas] = useState<TemaRevision[] | null>(null);
    const [nuevo, setNuevo] = useState('');
    const [siguienteClave, setSiguienteClave] = useState(1);

    const textoExtraido = material.estado_extraccion.caracteres > 0;
    const puedeSugerir = material.activo && material.autorizado_ia && textoExtraido;

    // Pide las sugerencias a la IA.
    async function sugerir() {
        setCargando(true);
        setError('');

        try {
            const respuesta = await materialesService.sugerirTemas(material.material_id);

            setTemas(
                respuesta.sugerencias.map((sugerencia, indice) => ({
                    clave: indice + 1,
                    nombre: sugerencia.nombre,
                    yaExiste: sugerencia.ya_existe,
                    // Lo que la materia ya tiene no se marca para guardar.
                    seleccionado: !sugerencia.ya_existe,
                })),
            );
            setSiguienteClave(respuesta.sugerencias.length + 1);
        } catch (fallo) {
            setError(describirError(fallo, 'No se pudieron sugerir temas').detalle);
        } finally {
            setCargando(false);
        }
    }

    // Edita un tema de la lista.
    const actualizar = (clave: number, cambios: Partial<TemaRevision>) =>
        setTemas((actuales) =>
            actuales?.map((tema) =>
                tema.clave === clave ? { ...tema, error: undefined, ...cambios } : tema,
            ) ?? null,
        );

    // Agrega un tema escrito por el docente.
    function agregarManual() {
        const nombre = nuevo.trim();
        if (nombre.length < 3) {
            setError('El nombre del tema debe tener al menos 3 caracteres.');
            return;
        }
        if ((temas ?? []).some((tema) => normalizar(tema.nombre) === normalizar(nombre))) {
            setError('Ese tema ya está en la lista.');
            return;
        }
        setError('');
        setTemas((actuales) => [
            ...(actuales ?? []),
            { clave: siguienteClave, nombre, yaExiste: false, seleccionado: true },
        ]);
        setSiguienteClave((clave) => clave + 1);
        setNuevo('');
    }

    // Temas que se van a guardar (seleccionados, con nombre válido y sin repetir).
    const porGuardar = (temas ?? []).filter(
        (tema) => tema.seleccionado && !tema.yaExiste && tema.nombre.trim().length >= 3,
    );

    // Guarda los temas elegidos con el servicio de temas que ya existe.
    async function guardar() {
        if (!temas) return;
        setGuardando(true);
        setError('');

        const guardados: number[] = [];
        const fallidos = new Map<number, string>();

        for (const tema of porGuardar) {
            try {
                await temasService.create({
                    nombre_tema: tema.nombre.trim(),
                    materia_id: material.materia_id,
                });
                guardados.push(tema.clave);
            } catch (fallo) {
                fallidos.set(tema.clave, describirError(fallo, 'No se pudo guardar').detalle);
            }
        }

        // Lo guardado sale de la lista; lo que falló queda para corregirlo.
        setTemas(
            temas
                .filter((tema) => !guardados.includes(tema.clave))
                .map((tema) =>
                    fallidos.has(tema.clave) ? { ...tema, error: fallidos.get(tema.clave) } : tema,
                ),
        );
        setGuardando(false);

        if (guardados.length > 0) {
            toast.exito(
                guardados.length === 1 ? 'Tema guardado' : 'Temas guardados',
                `${guardados.length} ${guardados.length === 1 ? 'tema se agregó' : 'temas se agregaron'} a ${material.materia ?? 'la materia'}.`,
            );
        }
        if (fallidos.size > 0) {
            toast.error(
                'Algunos temas no se guardaron',
                'Revisa los mensajes de la lista y corrige los nombres.',
            );
        }
    }

    return (
        <Card className="min-w-0 p-4 sm:p-5 @min-[850px]:col-span-3">
            <CardHeader
                titulo="Temas sugeridos con IA"
                descripcion="La IA propone temas según el contenido del material. Tú decides cuáles guardar."
            />

            {!puedeSugerir && (
                <Alerta tono="aviso" titulo="Aún no se puede sugerir temas" className="mt-4">
                    {!textoExtraido
                        ? 'Este material no tiene texto extraído, así que la IA no puede analizarlo.'
                        : !material.activo
                          ? 'El material está inactivo.'
                          : 'Autoriza el material para IA en la tarjeta «Uso del material en IA». Solo entonces su texto se enviará al proveedor.'}
                </Alerta>
            )}

            {error && (
                <Alerta tono="error" titulo="No se pudo completar la acción" className="mt-4">
                    {error}
                </Alerta>
            )}

            {temas === null ? (
                <button
                    type="button"
                    onClick={() => void sugerir()}
                    disabled={!puedeSugerir || cargando}
                    className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <Sparkles className="size-4" aria-hidden="true" />
                    {cargando ? 'Analizando el material...' : 'Sugerir temas con IA'}
                </button>
            ) : (
                <div className="mt-4 space-y-3">
                    {temas.length === 0 ? (
                        <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                            No quedan temas por revisar. Puedes agregar otros manualmente o pedir nuevas sugerencias.
                        </p>
                    ) : (
                        <ul className="space-y-2">
                            {temas.map((tema) => (
                                <li
                                    key={tema.clave}
                                    className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-2"
                                >
                                    <input
                                        type="checkbox"
                                        checked={tema.seleccionado && !tema.yaExiste}
                                        disabled={tema.yaExiste || guardando}
                                        onChange={(evento) =>
                                            actualizar(tema.clave, { seleccionado: evento.target.checked })
                                        }
                                        aria-label={`Guardar el tema ${tema.nombre}`}
                                        className="size-4"
                                    />
                                    <input
                                        type="text"
                                        value={tema.nombre}
                                        maxLength={MAX_NOMBRE}
                                        disabled={guardando}
                                        onChange={(evento) =>
                                            actualizar(tema.clave, { nombre: evento.target.value })
                                        }
                                        aria-label="Nombre del tema"
                                        className="min-h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                                    />
                                    {tema.yaExiste && (
                                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                                            Ya existe
                                        </span>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setTemas((actuales) =>
                                                actuales?.filter((otro) => otro.clave !== tema.clave) ?? null,
                                            )
                                        }
                                        disabled={guardando}
                                        aria-label={`Quitar el tema ${tema.nombre}`}
                                        className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
                                    >
                                        <X className="size-4" aria-hidden="true" />
                                    </button>
                                    {tema.error && (
                                        <p role="alert" className="w-full text-xs text-red-700 dark:text-red-300">
                                            {tema.error}
                                        </p>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}

                    {/* Agregar un tema a mano */}
                    <div className="flex flex-wrap gap-2">
                        <input
                            type="text"
                            value={nuevo}
                            maxLength={MAX_NOMBRE}
                            onChange={(evento) => setNuevo(evento.target.value)}
                            onKeyDown={(evento) => {
                                if (evento.key === 'Enter') {
                                    evento.preventDefault();
                                    agregarManual();
                                }
                            }}
                            placeholder="Agregar otro tema"
                            aria-label="Agregar otro tema"
                            className="min-h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
                        />
                        <button
                            type="button"
                            onClick={agregarManual}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-border px-3 text-sm font-medium text-foreground hover:bg-muted"
                        >
                            <Plus className="size-4" aria-hidden="true" />
                            Agregar
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                        <button
                            type="button"
                            onClick={() => void sugerir()}
                            disabled={!puedeSugerir || cargando || guardando}
                            className="text-sm font-medium text-primary hover:underline disabled:opacity-50"
                        >
                            {cargando ? 'Analizando...' : 'Volver a sugerir'}
                        </button>
                        <button
                            type="button"
                            onClick={() => void guardar()}
                            disabled={porGuardar.length === 0 || guardando}
                            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {guardando
                                ? 'Guardando...'
                                : `Guardar ${porGuardar.length} ${porGuardar.length === 1 ? 'tema' : 'temas'}`}
                        </button>
                    </div>
                </div>
            )}
        </Card>
    );
}
