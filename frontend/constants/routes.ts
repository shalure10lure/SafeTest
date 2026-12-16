import {
    AlignLeft,
    CalendarDays,
    CalendarPlus,
    ChartColumn,
    ClipboardCheck,
    ClipboardList,
    FileText,
    House,
    LayoutGrid,
    ListChecks,
    Plus,
    Sparkles,
    TrendingUp,
    User,
    BookOpen,
    Mail,
    History,
    Upload,
    Users,
    Copy,
    type LucideIcon,
} from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Rutas                                                               */
/* ------------------------------------------------------------------ */

export const ROUTES = {
    login: '/login',
    docente: {
        inicio: '/docente',
        resumen: '/docente/resumen',
        configurarPeriodo: '/docente/configurar-periodo',
        materias: '/docente/materias',
        periodos: '/docente/periodos',
        paralelos: '/docente/paralelos',
        estudiantes: '/docente/estudiantes',
        materiales: '/docente/materiales',
        materialNuevo: '/docente/materiales/nuevo',
        materialDetalle: (id: number | string) => `/docente/materiales/${id}`,
        preguntas: '/docente/preguntas',
        preguntaNueva: '/docente/preguntas/nuevo',
        preguntaEditar: (id: number | string) =>
            `/docente/preguntas/${id}/editar`,
        preguntaIA: '/docente/preguntas/generar-ia',
        preguntaIAHistorial: '/docente/preguntas/generar-ia/historial',
        preguntaIAGeneracion: (id: number | string) =>
            `/docente/preguntas/generar-ia/${id}`,
        temas: '/docente/temas',
        temaNuevo: '/docente/temas/nueva',
        temaEditar: (id: number | string) => `/docente/temas/${id}/editar`,
        evaluaciones: '/docente/evaluaciones',
        evaluacionNueva: '/docente/evaluaciones/nueva',
        evaluacionesGrupales: '/docente/evaluaciones-grupales',
        evaluacionGrupalNueva: '/docente/evaluaciones-grupales/nueva',
        evaluacionGrupal: (id: number | string) =>
            `/docente/evaluaciones-grupales/${id}`,
        evaluacionGrupalSeccion: (
            id: number | string,
            seccion: 'informacion' | 'actividad' | 'equipos' | 'configuracion' | 'resumen' | 'resultados',
        ) => `/docente/evaluaciones-grupales/${id}/${seccion}`,
        evaluacionGrupalEquipo: (id: number | string, equipoId: number | string) =>
            `/docente/evaluaciones-grupales/${id}/equipos/${equipoId}`,
        correccion: '/docente/calificaciones',
        reglas: '/docente/reglas',
        resultados: '/docente/resultados',
        estadisticas: '/docente/estadisticas',
        evaluacionPreguntas: (id: number) =>
            `/docente/evaluaciones/${id}/preguntas`,
        evaluacionEditar: (id: number) => `/docente/evaluaciones/${id}/editar`,
        evaluacionConfiguracion: (id: number) =>
            `/docente/evaluaciones/${id}/configuracion`,
        evaluacionAsignacion: (id: number) =>
            `/docente/evaluaciones/${id}/asignacion`,
        evaluacionResumen: (id: number) =>
            `/docente/evaluaciones/${id}/resumen`,
    },

    estudiante: {
        inicio: '/estudiante',
        invitaciones: '/estudiante/invitaciones',
        paralelos: '/estudiante/paralelos',
        paraleloDetalle: (id: number | string) =>
            `/estudiante/paralelos/${id}`,
        evaluaciones: '/estudiante/evaluaciones',
        evaluacionesGrupales: '/estudiante/evaluaciones-grupales',
        evaluacionGrupal: (id: number | string) =>
            `/estudiante/evaluaciones-grupales/${id}`,
        instruccionesEvaluacion: (id: number) =>
            `/estudiante/evaluaciones/${id}/instrucciones`,
        rendicionEvaluacion: (id: number) =>
            `/estudiante/evaluaciones/${id}/rendicion`,
        resultados: '/estudiante/resultados',
        resultadoDetalle: (id: number | string) =>
            `/estudiante/resultados/${id}`,
        retroalimentacionDetalle: (id: number | string) =>
            `/estudiante/resultados/${id}/retroalimentacion`,
        historial: '/estudiante/historial',
        perfil: '/estudiante/perfil',
    },
} as const;

/* ------------------------------------------------------------------ */
/* Tipos de navegación (los reutiliza cualquier rol)                   */
/* ------------------------------------------------------------------ */

/** Claves de contadores que el Sidebar sabe mostrar como badge. */
export type BadgeKey = 'evaluaciones' | 'correccion';

export interface AccionTopbar {
    label: string;
    href: string;
    variante: 'primaria' | 'secundaria';
    icono?: LucideIcon;
    disponible: boolean;
}

export interface TopbarItem {
    titulo?: string;
    subtitulo?: string;
    /** Texto intermedio del breadcrumb: SafeTest > Docente > {seccion} > {label} */
    seccion?: string;
    /** Si se indica, `seccion` es un enlace (ej. volver a «Mis paralelos»). */
    seccionHref?: string;
    /** Reemplaza el último texto del breadcrumb (por defecto, el label del ítem). */
    migaFinal?: string;
    acciones?: AccionTopbar[];
}

export interface RutaExtra {
    /** Rutas con parámetros que también activan el ítem (ej. /docente/evaluaciones/5/preguntas). */
    patron: RegExp;
    /** Topbar propio de esa ruta (otro paso del asistente, otro subtítulo). */
    topbar: TopbarItem;
}

export interface NavItem {
    label: string;
    href: string;
    icono: LucideIcon;
    /**
     * `false` = la pantalla todavía no existe. El ítem se muestra
     * deshabilitado en vez de llevar a un 404. Al crear la página,
     * solo hay que cambiar esto a `true`.
     */
    disponible: boolean;
    badgeKey?: BadgeKey;
    /** Qué muestra el Topbar cuando este ítem está activo. */
    topbar?: TopbarItem;
    /** Rutas dinámicas que también activan este ítem. */
    rutasExtra?: RutaExtra[];
}

export interface NavSection {
    titulo?: string;
    items: NavItem[];
}

/* ------------------------------------------------------------------ */
/* Navegación del docente                                              */
/* ------------------------------------------------------------------ */

export const NAV_DOCENTE: NavSection[] = [
    {
        titulo: 'Docente',
        items: [
            {
                label: 'Inicio',
                href: ROUTES.docente.inicio,
                icono: House,
                disponible: true,
                topbar: {
                    acciones: [
                        {
                            label: 'Gestión académica',
                            href: ROUTES.docente.resumen,
                            variante: 'secundaria',
                            disponible: true,
                        },
                        {
                            label: 'Nueva pregunta',
                            href: ROUTES.docente.preguntaNueva,
                            variante: 'primaria',
                            icono: Plus,
                            disponible: true,
                        },
                    ],
                },
                rutasExtra: [
                    {
                        // Pantalla 403: el sidebar sigue marcando "Inicio".
                        patron: /^\/docente\/acceso-no-autorizado\/?$/,
                        topbar: {
                            migaFinal: 'Acceso no autorizado',
                            titulo: 'Acceso no autorizado',
                        },
                    },
                ],
            },
        ],
    },
    {
        titulo: 'Gestión académica',
        items: [
            {
                label: 'Resumen',
                href: ROUTES.docente.resumen,
                icono: LayoutGrid,
                disponible: true,
                topbar: {
                    seccion: 'Gestión académica',
                    migaFinal: 'Resumen',
                    titulo: 'Gestión académica',
                    subtitulo:
                        'Tus materias, periodos, paralelos y estudiantes',
                },
            },
            {
                label: 'Configurar periodo',
                href: ROUTES.docente.configurarPeriodo,
                icono: CalendarPlus,
                disponible: true,
                topbar: {
                    seccion: 'Gestión académica',
                    titulo: 'Configurar periodo',
                    subtitulo:
                        'Crea el periodo, sus materias y paralelos en 3 pasos',
                },
            },
            {
                label: 'Mis materias',
                href: ROUTES.docente.materias,
                icono: AlignLeft,
                disponible: true,
            },
            {
                label: 'Mis periodos',
                href: ROUTES.docente.periodos,
                icono: CalendarDays,
                disponible: true,
            },
            {
                label: 'Mis paralelos',
                href: ROUTES.docente.paralelos,
                icono: LayoutGrid,
                disponible: true,
                topbar: {
                    titulo: 'Mis paralelos',
                    subtitulo: 'Administra los grupos de tus materias y periodos',
                },
            },
            {
                label: 'Mis estudiantes',
                href: ROUTES.docente.estudiantes,
                icono: User,
                disponible: true,
                topbar: {
                    seccion: 'Gestión académica',
                    titulo: 'Mis estudiantes',
                    subtitulo: 'Estudiantes incorporados a tus paralelos',
                },
            },
        ],
    },
    {
        items: [
            {
                label: 'Materiales académicos',
                href: ROUTES.docente.materiales,
                icono: FileText,
                disponible: true,
                topbar: {
                    seccion: 'Materiales',
                    titulo: 'Materiales académicos',
                    subtitulo:
                        'Carga documentos y decide cuáles se usan en la generación con IA',
                    acciones: [
                        {
                            label: 'Subir material',
                            href: ROUTES.docente.materialNuevo,
                            variante: 'primaria',
                            icono: Upload,
                            disponible: true,
                        },
                    ],
                },
                rutasExtra: [
                    {
                        patron: /^\/docente\/materiales\/nuevo\/?$/,
                        topbar: {
                            seccion: 'Materiales',
                            migaFinal: 'Subir material',
                            titulo: 'Subir material',
                            subtitulo:
                                'Formatos PDF, TXT y DOCX de hasta 10 MB',
                        },
                    },
                    {
                        patron: /^\/docente\/materiales\/\d+\/?$/,
                        topbar: {
                            seccion: 'Materiales',
                            migaFinal: 'Detalle del material',
                            titulo: 'Detalle del material',
                            subtitulo:
                                'Información, autorización para IA y eliminación',
                        },
                    },
                ],
            },
        ],
    },
    {
        titulo: 'Banco de preguntas',
        items: [
            {
                label: 'Todas las preguntas',
                href: ROUTES.docente.preguntas,
                icono: AlignLeft,
                disponible: true,
                topbar: {
                    migaFinal: 'Banco de preguntas',
                    titulo: 'Banco de preguntas',
                    subtitulo:
                        'Consulta y clasifica las preguntas de tus materias',
                    acciones: [
                        {
                            label: 'Generar con IA',
                            href: ROUTES.docente.preguntaIA,
                            variante: 'secundaria',
                            icono: Sparkles,
                            disponible: true,
                        },
                        {
                            label: 'Crear pregunta',
                            href: ROUTES.docente.preguntaNueva,
                            variante: 'primaria',
                            icono: Plus,
                            disponible: true,
                        },
                    ],
                },
            },
            {
                label: 'Crear pregunta',
                href: ROUTES.docente.preguntaNueva,
                icono: Plus,
                disponible: true,
                topbar: {
                    seccion: 'Banco de preguntas',
                    titulo: 'Crear pregunta',
                    subtitulo: 'Agrega una nueva pregunta al banco',
                },
                rutasExtra: [
                    {
                        patron: /^\/docente\/preguntas\/\d+\/editar\/?$/,
                        topbar: {
                            seccion: 'Banco de preguntas',
                            migaFinal: 'Editar pregunta',
                            titulo: 'Editar pregunta',
                            subtitulo:
                                'Actualiza el enunciado y su clasificación',
                        },
                    },
                ],
            },
            {
                label: 'Historial de IA',
                href: ROUTES.docente.preguntaIAHistorial,
                icono: History,
                disponible: true,
                topbar: {
                    seccion: 'Banco de preguntas',
                    migaFinal: 'Historial de IA',
                    titulo: 'Historial de generaciones con IA',
                    subtitulo: 'Todo lo que generaste y qué pasó con cada pregunta',
                    acciones: [
                        {
                            label: 'Generar con IA',
                            href: ROUTES.docente.preguntaIA,
                            variante: 'primaria',
                            icono: Sparkles,
                            disponible: true,
                        },
                    ],
                },
            },
            {
                label: 'Generar con IA',
                href: ROUTES.docente.preguntaIA,
                icono: Sparkles,
                disponible: true,
                topbar: {
                    seccion: 'Banco de preguntas',
                    titulo: 'Generar preguntas con IA',
                    subtitulo:
                        'Configura una generación asíncrona con tus materiales autorizados',
                    acciones: [
                        {
                            label: 'Todas las preguntas',
                            href: ROUTES.docente.preguntas,
                            variante: 'secundaria',
                            disponible: true,
                        },
                        {
                            label: 'Crear pregunta',
                            href: ROUTES.docente.preguntaNueva,
                            variante: 'primaria',
                            icono: Plus,
                            disponible: true,
                        },
                    ],
                },
            },
        ],
    },

    {
        titulo: 'Gestión de temas',
        items: [
            {
                label: 'Todos los temas',
                href: ROUTES.docente.temas,
                icono: BookOpen,
                disponible: true,
            },
            {
                label: 'Crear tema',
                href: ROUTES.docente.temaNuevo,
                icono: Plus,
                disponible: true,
            },
        ],
    },

    {
        titulo: 'Evaluaciones',
        items: [
            {
                label: 'Mis evaluaciones',
                href: ROUTES.docente.evaluaciones,
                icono: ClipboardList,
                disponible: true,
                topbar: {
                    titulo: 'Mis evaluaciones',
                    subtitulo: 'Gestión de todas tus evaluaciones',
                    acciones: [
                        {
                            label: 'Crear evaluación',
                            href: ROUTES.docente.evaluacionNueva,
                            variante: 'primaria',
                            icono: Plus,
                            disponible: true,
                        },
                    ],
                },
            },
            {
                label: 'Crear evaluación',
                href: ROUTES.docente.evaluacionNueva,
                icono: Plus,
                disponible: true,
                topbar: {
                    seccion: 'Evaluaciones',
                    migaFinal: 'Información',
                    titulo: 'Crear evaluación',
                    subtitulo: 'Paso 1 de 5 — Información general',
                },
                rutasExtra: [
                    {
                        patron: /^\/docente\/evaluaciones\/\d+\/editar\/?$/,
                        topbar: {
                            seccion: 'Evaluaciones',
                            migaFinal: 'Información',
                            titulo: 'Crear evaluación',
                            subtitulo: 'Paso 1 de 5 — Información general',
                        },
                    },
                    {
                        patron: /^\/docente\/evaluaciones\/\d+\/preguntas\/?$/,
                        topbar: {
                            seccion: 'Evaluaciones',
                            migaFinal: 'Preguntas',
                            titulo: 'Crear evaluación',
                            subtitulo: 'Paso 2 de 5 — Selección de preguntas',
                        },
                    },
                    {
                        patron: /^\/docente\/evaluaciones\/\d+\/configuracion\/?$/,
                        topbar: {
                            seccion: 'Evaluaciones',
                            migaFinal: 'Configuración',
                            titulo: 'Crear evaluación',
                            subtitulo: 'Paso 3 de 5 — Configuración',
                        },
                    },
                    {
                        patron: /^\/docente\/evaluaciones\/\d+\/asignacion\/?$/,
                        topbar: {
                            seccion: 'Evaluaciones',
                            migaFinal: 'Asignación',
                            titulo: 'Crear evaluación',
                            subtitulo: 'Paso 4 de 5 — Asignación',
                        },
                    },
                    {
                        patron: /^\/docente\/evaluaciones\/\d+\/resumen\/?$/,
                        topbar: {
                            seccion: 'Evaluaciones',
                            migaFinal: 'Resumen',
                            titulo: 'Crear evaluación',
                            subtitulo: 'Paso 5 de 5 — Resumen y publicación',
                        },
                    },
                ],
            },
            {
                label: 'Evaluaciones grupales',
                href: ROUTES.docente.evaluacionesGrupales,
                icono: Users,
                disponible: true,
                topbar: {
                    seccion: 'Evaluaciones',
                    migaFinal: 'Grupales',
                    titulo: 'Evaluaciones grupales',
                    subtitulo: 'Trabajo en equipo con nota grupal e individual',
                    acciones: [
                        {
                            label: 'Reutilizar una anterior',
                            href: `${ROUTES.docente.evaluacionGrupalNueva}?modo=reutilizar`,
                            variante: 'secundaria',
                            icono: Copy,
                            disponible: true,
                        },
                        {
                            label: 'Nueva evaluación grupal',
                            href: ROUTES.docente.evaluacionGrupalNueva,
                            variante: 'primaria',
                            icono: Plus,
                            disponible: true,
                        },
                    ],
                },
                rutasExtra: [
                    {
                        patron: /^\/docente\/evaluaciones-grupales\/nueva\/?$/,
                        topbar: {
                            seccion: 'Evaluaciones grupales',
                            seccionHref: ROUTES.docente.evaluacionesGrupales,
                            migaFinal: 'Nueva',
                            titulo: 'Nueva evaluación grupal',
                            subtitulo: 'Define qué harán los equipos y cómo se calificará',
                        },
                    },
                    {
                        patron: /^\/docente\/evaluaciones-grupales\/\d+\/(informacion|actividad|equipos|configuracion|resumen|resultados)\/?$/,
                        topbar: {
                            seccion: 'Evaluaciones grupales',
                            seccionHref: ROUTES.docente.evaluacionesGrupales,
                            migaFinal: 'Evaluación',
                            titulo: 'Evaluación grupal',
                            subtitulo: 'Sigue los pasos o revisa los resultados',
                        },
                    },
                    {
                        patron: /^\/docente\/evaluaciones-grupales\/\d+\/equipos\/\d+\/?$/,
                        topbar: {
                            seccion: 'Evaluaciones grupales',
                            seccionHref: ROUTES.docente.evaluacionesGrupales,
                            migaFinal: 'Seguimiento del equipo',
                            titulo: 'Seguimiento del equipo',
                            subtitulo: 'Trabajo, evidencias y calificación',
                        },
                    },
                    {
                        patron: /^\/docente\/evaluaciones-grupales\/\d+\/?$/,
                        topbar: {
                            seccion: 'Evaluaciones grupales',
                            seccionHref: ROUTES.docente.evaluacionesGrupales,
                            migaFinal: 'Detalle',
                            titulo: 'Evaluación grupal',
                            subtitulo: 'Prepara, publica y califica',
                        },
                    },
                ],
            },
        ],
    },
    {
        titulo: 'Corrección',
        items: [
            {
                label: 'Evaluaciones entregadas',
                href: ROUTES.docente.correccion,
                icono: ClipboardCheck,
                disponible: true,
                badgeKey: 'correccion',
            },
            {
                label: 'Reglas y puntajes',
                href: ROUTES.docente.reglas,
                icono: ListChecks,
                disponible: true,
                topbar: {
                    seccion: 'Corrección',
                    migaFinal: 'Reglas',
                    titulo: 'Reglas de corrección',
                    subtitulo:
                        'Configura cómo se corrigen las preguntas de tus evaluaciones',
                },
            },
        ],
    },
    {
        titulo: 'Resultados',
        items: [
            {
                label: 'Resultados',
                href: ROUTES.docente.resultados,
                icono: TrendingUp,
                disponible: true,
                topbar: {
                    seccion: 'Resultados',
                    migaFinal: 'Revisión general',
                    titulo: 'Revisión general de resultados',
                    subtitulo:
                        'Revisa, confirma y publica las notas de tus evaluaciones',
                },
            },
            {
                label: 'Estadísticas',
                href: ROUTES.docente.estadisticas,
                icono: ChartColumn,
                disponible: true,
                topbar: {
                    seccion: 'Resultados',
                    titulo: 'Estadísticas',
                    subtitulo: 'Análisis de rendimiento de tus materias',
                },
            },
        ],
    },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Navegación del estudiante.
 * Comparte Sidebar y Topbar con el módulo docente.
 */
export const NAV_ESTUDIANTE: NavSection[] = [
    {
        titulo: 'Estudiante',
        items: [
            {
                label: 'Inicio',
                href: ROUTES.estudiante.inicio,
                icono: House,
                disponible: true,
            },
            {
                label: 'Invitaciones',
                href: ROUTES.estudiante.invitaciones,
                icono: Mail,
                disponible: true,
                topbar: {
                    titulo: 'Mis invitaciones',
                    subtitulo: 'Consulta tus invitaciones a paralelos',
                },
                rutasExtra: [
                    {
                        patron: /^\/estudiante\/invitaciones\/\d+$/,
                        topbar: {
                            seccion: 'Invitaciones',
                            seccionHref: ROUTES.estudiante.invitaciones,
                            titulo: 'Detalle de invitación',
                            subtitulo: 'Revisa los datos del paralelo',
                            migaFinal: 'Detalle',
                        },
                    },
                ],
            },
            {
                label: 'Mis paralelos',
                href: ROUTES.estudiante.paralelos,
                icono: BookOpen,
                disponible: true,
                topbar: {
                    titulo: 'Mis paralelos',
                    subtitulo: 'Materias y grupos académicos en los que estás inscrito',
                },
                rutasExtra: [
                    {
                        patron: /^\/estudiante\/paralelos\/\d+$/,
                        topbar: {
                            seccion: 'Mis paralelos',
                            seccionHref: ROUTES.estudiante.paralelos,
                            titulo: 'Detalle del paralelo',
                            subtitulo: 'Datos del grupo y sus evaluaciones',
                            migaFinal: 'Detalle',
                        },
                    },
                ],
            },
            {
                label: 'Mis evaluaciones',
                href: ROUTES.estudiante.evaluaciones,
                icono: ClipboardList,
                disponible: true,
                topbar: {
                    seccion: 'Evaluaciones',
                    titulo: 'Mis evaluaciones',
                    subtitulo: 'Todas tus evaluaciones asignadas',
                },
                rutasExtra: [
                    {
                        patron: /^\/estudiante\/evaluaciones\/\d+\/instrucciones$/,
                        topbar: {
                            seccion: 'Mis evaluaciones',
                            seccionHref: ROUTES.estudiante.evaluaciones,
                            titulo: 'Instrucciones de la evaluación',
                            subtitulo: 'Lee con atención antes de comenzar',
                            migaFinal: 'Instrucciones',
                        },
                    },
                    {
                        patron: /^\/estudiante\/evaluaciones\/\d+\/rendicion$/,
                        topbar: {
                            seccion: 'Mis evaluaciones',
                            seccionHref: ROUTES.estudiante.evaluaciones,
                            titulo: 'Evaluación en curso',
                            subtitulo: 'Rendición activa',
                            migaFinal: 'Rendición',
                        },
                    },
                ],
            },
            {
                label: 'Evaluaciones grupales',
                href: ROUTES.estudiante.evaluacionesGrupales,
                icono: Users,
                disponible: true,
                topbar: {
                    seccion: 'Evaluaciones',
                    titulo: 'Evaluaciones grupales',
                    subtitulo: 'Trabaja con tu equipo y entrega en conjunto',
                },
                rutasExtra: [
                    {
                        patron: /^\/estudiante\/evaluaciones-grupales\/\d+\/?$/,
                        topbar: {
                            seccion: 'Evaluaciones grupales',
                            seccionHref: ROUTES.estudiante.evaluacionesGrupales,
                            titulo: 'Espacio de trabajo del equipo',
                            subtitulo: 'Tareas, respuestas, entrega y valoraciones',
                            migaFinal: 'Equipo',
                        },
                    },
                ],
            },
            {
                label: 'Resultados',
                href: ROUTES.estudiante.resultados,
                icono: TrendingUp,
                disponible: true,
                topbar: {
                    titulo: 'Mis resultados',
                    subtitulo: 'Solo se muestran resultados publicados por tus docentes',
                },
                rutasExtra: [
                    {
                        patron: /^\/estudiante\/resultados\/\d+\/retroalimentacion\/?$/,
                        topbar: {
                            seccion: 'Resultados',
                            seccionHref: ROUTES.estudiante.resultados,
                            titulo: 'Retroalimentación personalizada',
                            subtitulo:
                                'Análisis de tus respuestas por tema y recomendaciones de estudio',
                            migaFinal: 'Retroalimentación',
                        },
                    },
                    {
                        patron: /^\/estudiante\/resultados\/\d+$/,
                        topbar: {
                            seccion: 'Resultados',
                            seccionHref: ROUTES.estudiante.resultados,
                            titulo: 'Detalle del resultado',
                            subtitulo: 'Calificación y retroalimentación publicadas',
                            migaFinal: 'Detalle',
                        },
                    },
                ],
            },
            {
                label: 'Historial',
                href: ROUTES.estudiante.historial,
                icono: History,
                disponible: true,
                topbar: {
                    titulo: 'Historial de resultados',
                    subtitulo: 'Todas tus evaluaciones registradas',
                },
            },
            {
                label: 'Mi perfil',
                href: ROUTES.estudiante.perfil,
                icono: User,
                disponible: true,
                topbar: {
                    titulo: 'Mi perfil',
                    subtitulo: 'Tus datos y tu resumen académico',
                },
            },
        ],
    },
];

/**
 * Devuelve el ítem de menú que corresponde a la URL actual.
 * 1. Primero revisa las rutas con parámetros (`rutasExtra`).
 * 2. Después gana el href más largo, así `/docente/preguntas/nueva`
 *    activa "Crear pregunta" y no "Todas las preguntas".
 * Inicio solo coincide con la ruta exacta.
 */
export function buscarItemActivo(
    pathname: string,
    navegacion: NavSection[],
    inicioHref: string,
): NavItem | undefined {
    const items = navegacion.flatMap((seccion) => seccion.items);

    const porPatron = items.find((item) =>
        item.rutasExtra?.some((ruta) => ruta.patron.test(pathname)),
    );

    if (porPatron) return porPatron;

    const coincidencias = items.filter((item) =>
        item.href === inicioHref
            ? pathname === inicioHref
            : pathname === item.href || pathname.startsWith(`${item.href}/`),
    );

    return coincidencias.sort((a, b) => b.href.length - a.href.length)[0];
}

/** Topbar que corresponde a la URL: el de la ruta extra, o el del ítem. */
export function obtenerTopbar(
    item: NavItem | undefined,
    pathname: string,
): TopbarItem | undefined {
    const extra = item?.rutasExtra?.find((ruta) => ruta.patron.test(pathname));

    return extra?.topbar ?? item?.topbar;
}









