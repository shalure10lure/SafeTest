import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@/features/auth/hooks/useAuth";
import { ToastProvider } from "@/components/ui/ToastProvider";
import AvisoSesionExpirada from "@/components/ui/AvisoSesionExpirada";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SafeTest",
  description: "Plataforma web de gestión de evaluaciones académicas",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
     <body>
        <AuthProvider>
         <ToastProvider>{children}</ToastProvider>
         <AvisoSesionExpirada />
        </AuthProvider>
     </body>
    </html>
  );
}
