"use client";

import { Protegido } from "@/components/sesion";
import { Encabezado } from "@/components/ui";

export default function LayoutCliente({ children }: { children: React.ReactNode }) {
  return (
    <Protegido para="cliente">
      <Encabezado enlaces={[{ href: "/mis-ordenes", texto: "Mis vehículos" }]} />
      <main className="mx-auto max-w-3xl p-4">{children}</main>
    </Protegido>
  );
}
