"use client";

import type { ReactNode } from "react";

import AppShell from "@/components/layout/AppShell";
import ToggleTema, { useTemaEstudiante } from "@/components/ui/ToggleTema";
import RoleGuard from "@/features/auth/components/RoleGuard";
import NotificacionesEstudiante from "@/features/estudiante-panel/NotificacionesEstudiante";

import {
  NAV_ESTUDIANTE,
  ROUTES,
} from "@/constants/routes";

/**
 * Todas las páginas bajo /estudiante/*
 * comparten Sidebar y Topbar.
 */
export default function EstudianteLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Modo claro/oscuro del panel del estudiante.
  const { oscuro, alternar } = useTemaEstudiante();

  return (
    <RoleGuard rolPermitido="estudiante">
      <AppShell
        navegacion={NAV_ESTUDIANTE}
        etiquetaRol="EST"
        nombreRol="Estudiante"
        inicioHref={ROUTES.estudiante.inicio}
        subtituloInicio="Panel académico · SafeTest"
        herramientas={<ToggleTema oscuro={oscuro} onAlternar={alternar} />}
        campana={<NotificacionesEstudiante />}
        perfilHref={ROUTES.estudiante.perfil}
      >
        {children}
      </AppShell>
    </RoleGuard>
  );
}
