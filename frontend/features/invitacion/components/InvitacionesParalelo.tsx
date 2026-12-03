
"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import {
    CheckCircle2,
    Mail,
    AlertCircle,
} from "lucide-react";

import { useAuth } from "@/features/auth/hooks/useAuth";

import {
    conexionCorreoService,
    type EstadoConexionCorreo,
} from "@/features/auth/services/conexion-correo.service";

import {
    invitacionService,
    type Invitacion,
} from "../services/invitacion.service";
import InvitacionMasiva from "./InvitacionMasiva";

interface Props {
    paraleloId: number;
}

function mensajeError(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const mensaje = error.response?.data?.message;

        if (Array.isArray(mensaje)) {
            return mensaje.join(", ");
        }

        if (typeof mensaje === "string") {
            return mensaje;
        }
    }

    if (error instanceof Error) {
        return error.message;
    }

    return "Ocurrió un error inesperado.";
}

function mostrarFecha(fecha: string | null): string {
    if (!fecha) return "—";

    const valor = new Date(fecha);

    if (Number.isNaN(valor.getTime())) {
        return "—";
    }

    return valor.toLocaleString("es-BO", {
        dateStyle: "short",
        timeStyle: "short",
    });
}

export default function InvitacionesParalelo({
    paraleloId,
}: Props) {
    const { usuario, isInitializing } = useAuth();

    const [invitaciones, setInvitaciones] = useState<Invitacion[]>([]);
    const [conexion, setConexion] =
        useState<EstadoConexionCorreo | null>(null);

    const [cargando, setCargando] = useState(true);
    const [conectando, setConectando] = useState(false);

    const [error, setError] = useState("");
    const [aviso, setAviso] = useState("");

    const conectado = conexion?.conectado === true;

    // CARGAR INVITACIONES Y ESTADO DE GMAIL
    useEffect(() => {
        if (isInitializing || usuario?.tipo !== "docente") {
            return;
        }

        if (!Number.isInteger(paraleloId) || paraleloId <= 0) {
            return;
        }

        let activo = true;


        async function cargarDatos() {
            const [resultadoInvitaciones, resultadoGmail] =
                await Promise.allSettled([
                    invitacionService.listar(paraleloId),
                    conexionCorreoService.obtenerEstado(),
                ]);

            if (!activo) return;

            // Consultar las invitaciones independientemente.
            if (resultadoInvitaciones.status === "fulfilled") {
                setInvitaciones(resultadoInvitaciones.value);
            } else {
                setError(
                    "No se pudo cargar el historial de invitaciones.",
                );
            }

            // Consultar Gmail independientemente.
            if (resultadoGmail.status === "fulfilled") {
                setConexion(resultadoGmail.value);
            } else {
                setError(
                    "No se pudo comprobar la conexión de Gmail.",
                );
            }

            setCargando(false);
        }


        void cargarDatos();

        return () => {
            activo = false;
        };
    }, [
        paraleloId,
        usuario?.id,
        usuario?.tipo,
        isInitializing,
    ]);

    // MOSTRAR RESULTADO DE LA CONEXIÓN DE GMAIL
    useEffect(() => {
        const parametros = new URLSearchParams(
            window.location.search,
        );

        const resultado = parametros.get("gmail");

        if (resultado === "conectada") {
            setAviso("Gmail conectado correctamente.");
        } else if (resultado === "error") {
            setError(
                "Google no pudo completar la conexión de Gmail.",
            );
        } else if (resultado === "cancelado") {
            setError("La autorización fue cancelada.");
        }
    }, []);

    // CONECTAR GMAIL
    async function conectarGmail() {
        setError("");
        setConectando(true);

        try {
            const respuesta =
                await conexionCorreoService.iniciarConexion();

            const destino = new URL(respuesta.url);

            if (
                destino.protocol !== "https:" ||
                destino.hostname !== "accounts.google.com"
            ) {
                throw new Error(
                    "La dirección de autorización de Google no es válida.",
                );
            }

            sessionStorage.setItem(
                "safetest_gmail_retorno",
                window.location.pathname,
            );

            window.location.assign(respuesta.url);
        } catch (err) {
            setError(mensajeError(err));
            setConectando(false);
        }
    }

    // Vuelve a pedir el historial después de enviar un grupo
    async function refrescarHistorial() {
        try {
            setInvitaciones(await invitacionService.listar(paraleloId));
        } catch {
            setError("Las invitaciones se enviaron, pero no se pudo actualizar el historial.");
        }
    }

    // Correos que ya tienen una invitación pendiente o aceptada en este paralelo
    const correosOcupados = new Set(
        invitaciones
            .filter((i) => i.estado === "pendiente" || i.estado === "aceptada")
            .map((i) => i.correo_institucional.trim().toLowerCase()),
    );

    // VALIDACIONES DE ACCESO
    if (isInitializing) {
        return (
            < div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground" >
                Verificando sesión...
            </div>
        );
    }

    if (usuario?.tipo !== "docente") {
        return (
            <p className="text-sm text-red-600 dark:text-red-400" >
                Solo los docentes pueden gestionar invitaciones.
            </p>
        );
    }

    if (!Number.isInteger(paraleloId) || paraleloId <= 0) {
        return (
            <p className="text-sm text-red-600 dark:text-red-400" >
                El paralelo seleccionado no es válido.
            </p>
        );
    }

    if (cargando) {
        return (
            <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground" >
                Cargando invitaciones...
            </div>
        );
    }

    return (
        <div className="space-y-6" >
            {/* ENCABEZADO */}
            < div >
                <h2 className="text-xl font-bold text-foreground" >
                    Invitaciones
                </h2>

                < p className="mt-1 text-sm text-muted-foreground" >
                    Invita estudiantes a este paralelo utilizando
                    su correo electrónico.
                </p>
            </div>

            {/* ESTADO DE GMAIL */}
            <section className="rounded-xl border border-border bg-card p-5" >
                <div className="flex flex-wrap items-center justify-between gap-4" >
                    <div className="flex items-center gap-3" >
                        <div className="rounded-lg bg-secondary p-3 text-primary" >
                            <Mail size={20} />
                        </div>

                        < div >
                            <p className="font-semibold text-foreground" >
                                Correo de invitaciones
                            </p>

                            {
                                conectado ? (
                                    <p className="mt-1 flex items-center gap-2 text-sm text-success" >
                                        <CheckCircle2 size={16} />
                                        Gmail conectado: {conexion?.correo}
                                    </p>
                                ) : (
                                    <p className="mt-1 text-sm text-warning" >
                                        Necesitas conectar Gmail para enviar.
                                    </p>
                                )
                            }
                        </div>
                    </div>

                    {
                        !conectado && (
                            <button
                                type="button"
                                onClick={conectarGmail}
                                disabled={conectando}
                                className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                            >
                                {
                                    conectando
                                        ? "Conectando..."
                                        : "Conectar Gmail"
                                }
                            </button>
                        )
                    }
                </div>
            </section>

            {aviso && (
                <p role="status" className="rounded-lg border border-success/30 bg-success-background p-3 text-sm text-success">
                    {aviso}
                </p>
            )}
            {error && (
                <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
                    <AlertCircle size={18} className="shrink-0" />
                    {error}
                </p>
            )}

            {/* INVITACIÓN EN GRUPO */}
            <InvitacionMasiva
                paraleloId={paraleloId}
                conectado={conectado}
                correosOcupados={correosOcupados}
                onTerminado={() => void refrescarHistorial()}
            />

            {/* HISTORIAL DE INVITACIONES */}
            <section className="overflow-hidden rounded-xl border border-border bg-card" >
                <div className="border-b border-border px-6 py-4" >
                    <h3 className="font-semibold text-foreground" >
                        Invitaciones enviadas
                    </h3>

                    < p className="mt-1 text-sm text-muted-foreground" >
                        {invitaciones.length} invitación(es)
                        registrada(s) en este paralelo.
                    </p>
                </div>

                {
                    invitaciones.length === 0 ? (
                        <div className="px-6 py-12 text-center" >
                            <Mail
                                size={32}
                                className="mx-auto text-slate-400"
                            />

                            <p className="mt-3 font-medium text-foreground" >
                                Aún no hay invitaciones
                            </p>

                            < p className="mt-1 text-sm text-muted-foreground" >
                                Envía la primera invitación para comenzar.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto" >
                            <table className="min-w-full text-left text-sm" >
                                <thead className="bg-muted text-muted-foreground" >
                                    <tr>
                                        <th className="px-6 py-3 font-semibold" >
                                            Estudiante
                                        </th>

                                        < th className="px-6 py-3 font-semibold" >
                                            Estado
                                        </th>

                                        < th className="px-6 py-3 font-semibold" >
                                            Fecha de envío
                                        </th>
                                    </tr>
                                </thead>

                                < tbody className="divide-y divide-border" >
                                    {
                                        invitaciones.map((invitacion) => (
                                            <tr key={invitacion.invitacion_id} >
                                                <td className="px-6 py-4 text-foreground" >
                                                    {invitacion.correo_institucional}
                                                </td>

                                                < td className="px-6 py-4" >
                                                    <span
                                                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${invitacion.estado === "pendiente"
                                                            ? "bg-warning-background text-warning"
                                                            : invitacion.estado === "aceptada"
                                                                ? "bg-success-background text-success"
                                                                : "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
                                                            }`}
                                                    >
                                                        {
                                                            invitacion.estado === "pendiente"
                                                                ? "Pendiente"
                                                                : invitacion.estado === "aceptada"
                                                                    ? "Aceptada"
                                                                    : "Error de envío"
                                                        }
                                                    </span>
                                                </td>

                                                < td className="px-6 py-4 text-muted-foreground" >
                                                    {mostrarFecha(invitacion.fecha_envio)}
                                                </td>
                                            </tr>
                                        ))
                                    }
                                </tbody>
                            </table>
                        </div>
                    )}
            </section>
        </div>
    );
}


