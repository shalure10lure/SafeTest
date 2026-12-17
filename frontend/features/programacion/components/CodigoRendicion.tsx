'use client';

import { useEffect, useState } from 'react';
import EditorCodigo from './EditorCodigo';
import type { BorradoresRendicion, EstadoBorrador } from '../borradores-rendicion';
import type { LenguajeCodigo, ResultadoConsolaCodigo, SolicitudCodigo } from '../types';

export default function CodigoRendicion({ clave, estado, almacen, ejecutar, disabled }: {
    clave: string;
    estado?: EstadoBorrador;
    almacen: BorradoresRendicion;
    ejecutar: (solicitud: SolicitudCodigo) => Promise<ResultadoConsolaCodigo>;
    disabled: boolean;
}) {
    const [lenguajePendiente, setLenguajePendiente] = useState<LenguajeCodigo | null>(null);
    useEffect(() => { void almacen.cargar(clave); }, [almacen, clave]);
    if (!estado?.ejercicio || !estado.borrador) return (
        <div className="space-y-2 rounded-lg border border-border p-3">
            <p role={estado?.error ? 'alert' : 'status'} className="text-sm">{estado?.error || 'Cargando ejercicio…'}</p>
            {estado?.error && <button type="button" disabled={disabled} onClick={() => void almacen.cargar(clave)} className="text-sm underline">Reintentar carga</button>}
        </div>
    );
    const { ejercicio, borrador } = estado;
    return <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Tu código se guarda como borrador. Al finalizar la evaluación se calificará la última versión guardada con los casos públicos y ocultos.</p>
        <EditorCodigo lenguajes={ejercicio.lenguajes_permitidos} lenguaje={borrador.lenguaje} codigo={borrador.codigo}
            disabled={disabled || lenguajePendiente !== null} casosPublicos={ejercicio.casos_publicos}
            onCambiarCodigo={codigo => almacen.cambiar(clave, { ...borrador, codigo })}
            onCambiarLenguaje={lenguaje => {
                if (lenguaje === borrador.lenguaje) return;
                setLenguajePendiente(lenguaje);
            }} ejecutar={ejecutar} />
        {lenguajePendiente && <div role="status" className="space-y-2 rounded-lg border border-border p-3 text-sm">
            <p>Cambiar el lenguaje reemplaza el borrador por la plantilla de {lenguajePendiente === 'python3' ? 'Python' : 'C++'}. ¿Continuar?</p>
            <div className="flex flex-wrap gap-3">
                <button type="button" disabled={disabled} className="text-primary underline" onClick={() => {
                    almacen.cambiar(clave, { lenguaje: lenguajePendiente, codigo: ejercicio.codigo_inicial[lenguajePendiente] ?? '' });
                    setLenguajePendiente(null);
                }}>Cambiar lenguaje</button>
                <button type="button" onClick={() => setLenguajePendiente(null)} className="underline">Cancelar cambio</button>
            </div>
        </div>}
        <div aria-live="polite" className="flex flex-wrap items-center gap-2 text-sm">
            <span>{estado.guardando ? 'Guardando borrador…' : estado.sucio ? 'Cambios sin guardar' : 'Borrador al día'}</span>
            {estado.error && <span role="alert" className="text-red-600 dark:text-red-400">{estado.error}</span>}
            {estado.sucio && !estado.guardando && <button type="button" disabled={disabled} className="text-primary underline" onClick={() => void almacen.reintentar(clave)}>Reintentar guardado</button>}
        </div>
    </div>;
}
