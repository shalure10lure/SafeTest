
"use client";

import { GraduationCap, UserRound } from "lucide-react";
import type { Rol } from "../types";

interface RoleSelectionProps {
  selectedRole: Rol | null;
  onSelect: (role: Rol) => void;
  onContinue: () => void;
}

export default function RoleSelection({
  selectedRole,
  onSelect,
  onContinue,
}: RoleSelectionProps) {
  const roles = [
    {
      id: "docente" as const,
      title: "DOCENTE",
      description: "Gestiona tus cursos y evaluaciones.",
      Icon: GraduationCap,
      color: "text-brand",
      background: "bg-secondary",
    },
    {
      id: "estudiante" as const,
      title: "ESTUDIANTE",
      description: "Participa en tus cursos y realiza evaluaciones.",
      Icon: UserRound,
      color: "text-primary",
      background: "bg-secondary",
    },
  ];

  return (
    <div className="w-full">
      {/* Indicador de paso */}
      <div className="mb-5 flex items-center gap-2">
        <span className="h-1 w-5 rounded-full bg-primary" />
        <span className="h-1 w-3 rounded-full bg-border" />
        <span className="ml-2 text-xs text-muted-foreground">
          Paso 1 de 2
        </span>
      </div>

      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl text-foreground">
        Crear cuenta
      </h1>

      <p className="mt-2 text-sm text-muted-foreground">
        Selecciona cómo utilizarás SafeTest
      </p>

      <div className="mt-7 space-y-3">
        {roles.map(
          ({
            id,
            title,
            description,
            Icon,
            color,
            background,
          }) => {
            const active = selectedRole === id;

            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(id)}
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:gap-4 sm:p-4 ${
                  active
                    ? "border-primary bg-secondary ring-2 ring-primary/15"
                    : "border-border bg-card hover:border-primary/50"
                }`}
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${background} ${color}`}
                >
                  <Icon size={21} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-bold tracking-wider ${color}`}>
                    {title}
                  </p>

                  <p className="mt-1 text-sm text-foreground">
                    {description}
                  </p>
                </div>

                <div
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                    active
                      ? "border-primary"
                      : "border-input"
                  }`}
                >
                  {active && (
                    <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                  )}
                </div>
              </button>
            );
          },
        )}
      </div>

      <button
        type="button"
        onClick={onContinue}
        disabled={!selectedRole}
        className="mt-6 min-h-11 w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
      >
        Continuar
      </button>
    </div>
  );
}
