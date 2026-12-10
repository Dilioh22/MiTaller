"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { esPersonal, useSesion } from "@/components/sesion";

export default function Inicio() {
  const { cargando, perfil } = useSesion();
  const router = useRouter();

  useEffect(() => {
    if (cargando) return;
    if (!perfil) router.replace("/login");
    else router.replace(esPersonal(perfil) ? "/taller" : "/mis-ordenes");
  }, [cargando, perfil, router]);

  return <div className="p-10 text-center text-gray-500">Cargando…</div>;
}
