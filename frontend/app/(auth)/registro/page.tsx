
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft,ShieldCheck } from "lucide-react";

import AuthBrandPanel from "@/features/auth/components/AuthBrandPanel";
import RoleSelection from "@/features/auth/components/RoleSelection";
import RegisterForm from "@/features/auth/components/RegisterForm";

import type { Rol } from "@/features/auth/types";
import { rutaSeguraAceptacion } from "@/features/invitacion/services/aceptacion-invitacion.service";

export default function RegistroPage() {
  const [paso, setPaso] = useState<1 | 2>(1);
  const [rol, setRol] = useState<Rol | null>(null);

  const [loginHref, setLoginHref] = useState("/login");

  useEffect(() => {
    const parametros = new URLSearchParams(
      window.location.search,
    );

    const retorno = rutaSeguraAceptacion(
      parametros.get("next"),
    );

    if (retorno) {
      setLoginHref(
        `/login?next=${encodeURIComponent(retorno)}`,
      );
    }
  }, []);

  function continuar() {
    if (rol !== null) {
      setPaso(2);
    }
  }

  function volver() {
    setPaso(1);
  }

  return (
    <div className="flex min-h-dvh w-full bg-background">
      {/* Panel izquierdo reutilizable */}
      <AuthBrandPanel />

      {/* Panel derecho */}
      <section className="flex min-h-dvh min-w-0 flex-1 items-center justify-center px-4 py-8 sm:px-8 sm:py-12 xl:px-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex size-10 items-center justify-center rounded-xl bg-brand-dark text-white">
              <ShieldCheck className="size-5" />
            </div>

            <span className="text-xl font-bold text-foreground">
              SafeTest
            </span>
          </div>
          {paso === 1 ? (
            <>
              {/* Volver a Login */}
              <Link
                href={loginHref}
                className="mb-7 inline-flex items-center gap-2 text-sm text-slate-500 transition hover:text-blue-600"
              >
                <ArrowLeft size={15} />
                Volver a iniciar sesión
              </Link>

              <RoleSelection
                selectedRole={rol}
                onSelect={setRol}
                onContinue={continuar}
              />

              <p className="mt-7 text-center text-sm text-slate-500">
                ¿Ya tienes una cuenta?{" "}
                <Link
                  href={loginHref}
                  className="font-semibold text-blue-600 hover:underline"
                >
                  Iniciar sesión
                </Link>
              </p>
            </>
          ) : (
            rol && (
              <RegisterForm
                key={rol}
                rol={rol}
                onBack={volver}
                loginHref={loginHref}
              />
            )
          )}
        </div>
      </section>
    </div>
  );
}
