"use client";

import { Protegido, useSesion } from "@/components/sesion";
import { Encabezado } from "@/components/ui";

export default function LayoutTaller({ children }: { children: React.ReactNode }) {
  const { perfil } = useSesion();
  const enlaces = [
    { href: "/taller", texto: "Tablero" },
    { href: "/taller/nueva", texto: "Nueva orden" },
    { href: "/taller/clientes", texto: "Clientes" },
  ];
  if (perfil?.rol === "admin") enlaces.push({ href: "/taller/usuarios", texto: "Usuarios" });
  return (
    <Protegido para="personal">
      <Encabezado enlaces={enlaces} />
      <main className="mx-auto max-w-6xl p-4">{children}</main>
    </Protegido>
  );
}
