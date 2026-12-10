import type { Metadata } from "next";
import "./globals.css";
import { ProveedorSesion } from "@/components/sesion";

export const metadata: Metadata = {
  title: "MiTaller",
  description: "Control de órdenes del taller mecánico y seguimiento en vivo para clientes",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full bg-gray-50 text-gray-900">
        <ProveedorSesion>{children}</ProveedorSesion>
      </body>
    </html>
  );
}
