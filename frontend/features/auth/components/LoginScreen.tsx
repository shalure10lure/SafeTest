import AuthBrandPanel from "./AuthBrandPanel";
import LoginForm from "./LoginForm";

/** Pantalla compartida por / y /login. */
export default function LoginScreen() {
  return (
    <div className="flex min-h-dvh w-full bg-background">
      <AuthBrandPanel />
      <section className="flex min-h-dvh min-w-0 flex-1 items-center justify-center px-4 py-8 sm:px-8 sm:py-12 xl:px-12">
        <LoginForm />
      </section>
    </div>
  );
}
