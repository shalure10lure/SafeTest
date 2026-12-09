'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';

import Sidebar from '@/components/layout/Sidebar';
import Topbar, { type Migaja } from '@/components/layout/Topbar';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import LinkButton from '@/components/ui/LinkButton';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
    ROUTES,
    buscarItemActivo,
    obtenerTopbar,
    type BadgeKey,
    type NavSection,
} from '@/constants/routes';

interface AppShellProps {
    children: ReactNode;
    navegacion: NavSection[];
    /** Chip junto al logo: "DOC", "EST"... */
    etiquetaRol: string;
    /** Nombre del rol en el breadcrumb: "Docente", "Estudiante"... */
    nombreRol: string;
    inicioHref: string;
    badges?: Partial<Record<BadgeKey, number>>;
    notificaciones?: number;
    /** Botones extra de la barra superior (ej. modo oscuro). */
    herramientas?: ReactNode;
    /** Campana de notificaciones propia del rol. */
    campana?: ReactNode;
    /** Si se indica, el bloque del usuario en el menú lleva a su perfil. */
    perfilHref?: string;
    subtituloInicio?: string;
}

export default function AppShell({
    children,
    navegacion,
    etiquetaRol,
    nombreRol,
    inicioHref,
    subtituloInicio = 'Panel de gestión · SafeTest',
    badges,
    notificaciones,
    herramientas,
    campana,
    perfilHref,
}: AppShellProps) {
    const pathname = usePathname();
    const router = useRouter();
    const { usuario, logout } = useAuth();

    const [menuAbierto, setMenuAbierto] = useState(false);
    // Modal «¿Cerrar sesión?»: se abre desde el menú lateral y el icono del usuario.
    const [confirmandoSalida, setConfirmandoSalida] = useState(false);
    const [saliendo, setSaliendo] = useState(false);

    // Cerrar el menú móvil con Escape.
    useEffect(() => {
        if (!menuAbierto) return;

        function alPresionar(evento: KeyboardEvent) {
            if (evento.key === 'Escape') setMenuAbierto(false);
        }

        window.addEventListener('keydown', alPresionar);
        return () => window.removeEventListener('keydown', alPresionar);
    }, [menuAbierto]);

    const itemActivo = buscarItemActivo(pathname, navegacion, inicioHref);
    const esInicio = pathname === inicioHref;
    const topbar = obtenerTopbar(itemActivo, pathname);

    // Solo estos módulos muestran el encabezado debajo de la barra superior.
    const encabezadoEnContenido = Boolean(
        esInicio ||
        topbar?.titulo ||
        topbar?.subtitulo ||
        topbar?.acciones?.length
    );

    const migas: Migaja[] = [
        { label: 'SafeTest' },
        { label: nombreRol, href: inicioHref },
        ...(topbar?.seccion
            ? [{ label: topbar.seccion, href: topbar.seccionHref }]
            : []),
        {
            label: esInicio
                ? 'Inicio'
                : (topbar?.migaFinal ?? itemActivo?.label ?? ''),
        },
    ].filter((miga) => miga.label !== '');

    const primerNombre = usuario?.nombre.split(' ')[0] ?? nombreRol;

    // Primero se pide confirmación (en móvil se cierra antes el cajón del menú).
    function pedirConfirmacionSalida() {
        setMenuAbierto(false);
        setConfirmandoSalida(true);
    }

    // Se ejecuta solo cuando el usuario confirma en el modal.
    async function cerrarSesion() {
        setSaliendo(true);
        try {
            await logout();
        } catch {
            // useAuth ya limpia la sesión local aunque el servidor falle.
        } finally {
            router.replace(ROUTES.login);
        }
    }

    const sidebar = (
        <Sidebar
            secciones={navegacion}
            hrefActivo={itemActivo?.href}
            etiquetaRol={etiquetaRol}
            inicioHref={inicioHref}
            badges={badges}
            usuario={
                usuario ? { nombre: usuario.nombre, correo: usuario.correo } : null
            }
            perfilHref={perfilHref}
            onLogout={pedirConfirmacionSalida}
            onNavigate={() => setMenuAbierto(false)}
        />
    );

    return (
        // Mantiene el layout dentro de la ventana; solo el contenido tiene scroll.
        <div className="fixed inset-0 flex overflow-clip bg-background text-foreground">
            {/* Sidebar fijo en escritorio */}
            <div className="hidden w-60 shrink-0 lg:block">{sidebar}</div>

            {/* Sidebar tipo cajón en móvil */}
            {menuAbierto && (
                <div className="fixed inset-0 z-40 lg:hidden">
                    <button
                        type="button"
                        aria-label="Cerrar menú"
                        onClick={() => setMenuAbierto(false)}
                        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                    />
                    <div className="relative h-full w-64 max-w-[85vw] shadow-xl">
                        {sidebar}
                    </div>
                </div>
            )}

            {/* Confirmación de cierre de sesión (mismo modal del resto de la app) */}
            <ConfirmDialog
                abierto={confirmandoSalida}
                titulo="¿Cerrar sesión?"
                textoConfirmar="Cerrar sesión"
                varianteConfirmar="destructiva"
                procesando={saliendo}
                cerrarAlHacerClickFuera
                onCancelar={() => setConfirmandoSalida(false)}
                onConfirmar={() => void cerrarSesion()}
            >
                <p>Serás redirigido a la pantalla de inicio de sesión.</p>
                <p>Asegúrate de haber guardado cualquier trabajo en curso antes de salir.</p>
            </ConfirmDialog>

            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                <Topbar
                    migas={migas}
                    titulo={
                        encabezadoEnContenido
                            ? undefined
                            : esInicio ? `Bienvenido, ${primerNombre}` : topbar?.titulo
                    }
                    subtitulo={
                        encabezadoEnContenido
                            ? undefined
                            : esInicio ? subtituloInicio : topbar?.subtitulo
                    }
                    acciones={encabezadoEnContenido ? undefined : topbar?.acciones}
                    notificaciones={notificaciones}
                    herramientas={herramientas}
                    campana={campana}
                    onAbrirMenu={() => setMenuAbierto(true)}
                />

                {/* Las páginas aportan su propio <main>. */}
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
                    {encabezadoEnContenido && topbar?.titulo && (
                        <div className="mx-auto w-full min-w-0 max-w-7xl px-3 pt-3 sm:px-6 sm:pt-6">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                <div className="min-w-0">
                                    <h1 className="text-xl font-semibold text-foreground">
                                        {topbar.titulo}
                                    </h1>
                                    {topbar.subtitulo && (
                                        <p className="text-sm text-muted-foreground">
                                            {topbar.subtitulo}
                                        </p>
                                    )}
                                </div>
                                {(topbar.acciones?.length ?? 0) > 0 && (
                                    <div className="flex flex-wrap gap-2">
                                        {topbar.acciones?.map((accion) => (
                                            <LinkButton
                                                key={accion.label}
                                                href={accion.href}
                                                variante={accion.variante}
                                                icono={accion.icono}
                                                disponible={accion.disponible}
                                                className="min-h-11 w-full sm:w-auto"
                                            >
                                                {accion.label}
                                            </LinkButton>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                    {children}
                </div>
            </div>
        </div>
    );
}





